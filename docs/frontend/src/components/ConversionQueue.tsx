import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Download, File, Package, Plus, Trash2, X, Zap } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { accepts, targetLabels, targetsFor, type Target, type Tool } from '../lib/catalog'
import { useLocale } from '../lib/i18n'

type Output = { name: string; blob: Blob }
type QueueFile = { id: number; file: File; target: Target; choices: Target[]; quality: number; range: string; status: 'ready' | 'processing' | 'finished' | 'error'; progress: number; output?: Output; error?: string; needsMerge?: boolean }
const extension = (file: File) => `.${file.name.split('.').pop()?.toLowerCase()}`
const nameFor = (file: File, ext: string, suffix = '') => `${file.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_') || 'file'}${suffix}.${ext}`

function size(bytes: number) {
  return bytes < 1024 ? `${bytes} B` : bytes < 1_048_576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`
}
function comparison(original: number, result: number) {
  const percent = Math.round((result / original - 1) * 100)
  return `${size(original)} → ${size(result)} (${percent > 0 ? '+' : ''}${percent}%)`
}
function download({ name, blob }: Output) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
async function convert(item: QueueFile, progress: (value: number) => void): Promise<Output> {
  const { target, file, quality, range } = item
  if (target === 'png' || target === 'jpg' || target === 'webp') {
    const blob = extension(file) === '.svg'
      ? await (await import('../lib/svgToPng')).default(file, target, quality)
      : await (await import('../lib/imageConverter')).convertImage(file, target, quality)
    return { name: nameFor(file, target, target === extension(file).slice(1) ? '-converted' : ''), blob }
  }
  if (target === 'mp3' || target === 'wav') {
    const blob = await (await import('../lib/mediaConverter')).convertMedia(file, target, progress)
    return { name: nameFor(file, target), blob }
  }
  const pdf = await import('../lib/pdfTools')
  if (target === 'pdf-split') return { name: nameFor(file, 'pdf', '-pages'), blob: await pdf.splitPdf(file, range) }
  if (target === 'text-pdf') return { name: nameFor(file, 'pdf'), blob: await pdf.textToPdf(file) }
  return { name: nameFor(file, 'pdf', '-optimized'), blob: await pdf.compressPdf(file) }
}

export function useConversionQueue(tool?: Tool, source = '', target: Target | '' = '') {
  const { t } = useLocale()
  const [files, setFiles] = useState<QueueFile[]>([])
  const [busy, setBusy] = useState(false)
  const [zipping, setZipping] = useState(false)
  const [notice, setNotice] = useState('')
  const [merged, setMerged] = useState<(Output & { original: number }) | null>(null)
  const nextId = useRef(0)
  const locked = useRef(false)

  function add(incoming: File[]) {
    if (locked.current) return
    const accepted: QueueFile[] = [], issues: string[] = []
    for (const file of incoming) {
      const ext = extension(file)
      const choices = accepts(source, tool?.accept).split(',').includes(ext) ? targetsFor(ext, tool) : []
      if (!choices.length || target && !choices.includes(target)) issues.push(`${file.name}: ${t('unsupported')}`)
      else if (!file.size || file.size > 50 * 1024 * 1024) issues.push(`${file.name}: ${t('sizeError')}`)
      else if (files.length + accepted.length >= 20 || [...files, ...accepted].reduce((n, entry) => n + entry.file.size, file.size) > 160 * 1024 * 1024) issues.push(t('limit'))
      else accepted.push({ id: ++nextId.current, file, choices, target: target || choices[0], quality: 82, range: '', status: 'ready', progress: 0 })
    }
    if (accepted.some(item => item.target === 'pdf-merge')) invalidateMerge()
    setFiles(old => [...old, ...accepted])
    setNotice([...new Set(issues)].slice(0, 5).join(' '))
  }
  function invalidateMerge() {
    setMerged(null)
    setFiles(old => old.map(item => item.target === 'pdf-merge' ? { ...item, status: 'ready', progress: 0, error: undefined, needsMerge: false } : item))
  }
  function patch(id: number, change: Partial<QueueFile>) {
    setFiles(old => old.map(item => item.id === id ? { ...item, ...change } : item))
  }
  function update(id: number, change: Partial<QueueFile>) {
    if (files.some(item => item.id === id && item.target === 'pdf-merge') || change.target === 'pdf-merge') invalidateMerge()
    patch(id, { ...change, status: 'ready', progress: 0, output: undefined, error: undefined, needsMerge: false })
  }
  async function process() {
    if (locked.current) return
    const pending = files.filter(item => item.status !== 'finished')
    const merge = pending.filter(item => item.target === 'pdf-merge')
    locked.current = true
    setBusy(true)
    setNotice('')
    try {
      if (merge.length === 1) patch(merge[0].id, { status: 'error', needsMerge: true })
      if (merge.length > 1) {
        const patchGroup = (change: Partial<QueueFile>) => setFiles(old => old.map(item => merge.some(entry => entry.id === item.id) ? { ...item, ...change } : item))
        patchGroup({ status: 'processing', progress: 5, error: undefined, needsMerge: false })
        try {
          const blob = await (await import('../lib/pdfTools')).mergePdfs(merge.map(item => item.file), progress => patchGroup({ progress }))
          setMerged({ blob, name: 'snapconvert-merged.pdf', original: merge.reduce((n, entry) => n + entry.file.size, 0) })
          patchGroup({ status: 'finished', progress: 100 })
        } catch (error) { patchGroup({ status: 'error', progress: 0, error: message(error) }) }
      }
      for (const item of pending.filter(entry => entry.target !== 'pdf-merge')) {
        patch(item.id, { status: 'processing', progress: 8, error: undefined })
        try {
          await new Promise(resolve => setTimeout(resolve, 30))
          const output = await convert(item, progress => patch(item.id, { progress }))
          patch(item.id, { status: 'finished', progress: 100, output })
        } catch (error) { patch(item.id, { status: 'error', progress: 0, error: message(error) }) }
      }
    } finally { setBusy(false); locked.current = false }
  }
  function message(error: unknown) {
    return error instanceof Error ? error.message : typeof error === 'string' ? error : 'Could not process this file.'
  }
  const outputs = [...files.flatMap(item => item.output ? [item.output] : []), ...(merged ? [merged] : [])]
  async function zip() {
    if (locked.current) return
    setZipping(true)
    locked.current = true
    try {
      const JSZip = (await import('jszip')).default
      const archive = new JSZip()
      const names = new Set<string>()
      for (const item of outputs) {
        let name = item.name
        for (let i = 2; names.has(name.toLowerCase()); i++) name = item.name.replace(/(\.[^.]+)$/, `-${i}$1`)
        names.add(name.toLowerCase())
        archive.file(name, item.blob)
      }
      download({ name: 'snapconvert-results.zip', blob: await archive.generateAsync({ type: 'blob' }) })
    } catch (error) { setNotice(message(error)) }
    finally { locked.current = false; setZipping(false) }
  }
  return {
    files, busy, zipping, merged, notice, add, process, zip, update, outputs,
    remove(id: number) { if (files.some(item => item.id === id && item.target === 'pdf-merge')) invalidateMerge(); setFiles(old => old.filter(item => item.id !== id)) },
    clear() { setFiles([]); setNotice(''); setMerged(null) },
    move(index: number, offset: number) {
      if (index + offset < 0 || index + offset >= files.length) return
      invalidateMerge()
      setFiles(old => { const next = [...old]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; return next })
    },
  }
}

const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold hover:border-accent disabled:opacity-50'
const statusColors = { ready: 'bg-field text-muted', processing: 'bg-signal/15 text-accent', finished: 'bg-emerald-500/15 text-emerald-300 [[data-theme=light]_&]:text-emerald-800', error: 'bg-rose-500/15 text-rose-300 [[data-theme=light]_&]:text-rose-800' }
export default function ConversionQueue({ queue, onAdd }: { queue: ReturnType<typeof useConversionQueue>; onAdd: () => void }) {
  const reduced = useReducedMotion()
  const { t, targetLabel } = useLocale()
  const disabled = queue.busy || queue.zipping
  return <>
    {queue.notice && <p role="alert" className="mt-4 rounded-xl border border-line bg-panel p-4 text-sm text-ink">{queue.notice}</p>}
    {!!queue.files.length && <section aria-label={t('queue')} className="mt-3 rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
        <h2 className="font-display text-lg font-bold">{t('queue')} <span className="ms-1 text-sm font-medium text-muted">({queue.files.length})</span></h2>
        <button className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm text-muted hover:text-ink disabled:opacity-50" disabled={disabled} onClick={queue.clear}><Trash2 size={15}/> {t('clear')}</button>
      </div>
      {queue.files.some(item => item.target === 'mp3' || item.target === 'wav') && <p className="px-4 pb-2 text-sm text-muted">{t('mediaNote')}</p>}
      <ul>
        {queue.files.map((item, index) => <motion.li key={item.id} initial={reduced ? false : { y: 4 }} animate={{ y: 0 }} className="border-t border-line bg-base/60 px-3 py-2 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex min-w-0 flex-[1_1_175px] items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-signal/10 text-accent"><File size={18}/></span>
              <p dir="auto" className="min-w-0 [overflow-wrap:anywhere] text-sm font-bold">{item.file.name}</p>
            </div>
            <bdi className="text-sm text-muted tabular-nums lg:min-w-36">{item.output ? comparison(item.file.size, item.output.blob.size) : size(item.file.size)}</bdi>
            <span role="status" className={`rounded-full px-2.5 py-1 text-xs font-bold uppercase ${statusColors[item.status]}`}>{t(item.status)}</span>
            <label className="sr-only" htmlFor={`format-${item.id}`}>{t('format')} — {item.file.name}</label>
            <select className="ms-auto min-h-11 max-w-full rounded-lg border border-line bg-field px-2 text-sm" id={`format-${item.id}`} value={item.target} disabled={disabled || item.choices.length === 1} onChange={e => queue.update(item.id, { target: e.target.value as Target })}>{item.choices.map(choice => <option key={choice} value={choice}>{targetLabel(choice, targetLabels[choice])}</option>)}</select>
            <button disabled={!item.output} onClick={() => item.output && download(item.output)} aria-label={`${t('download')} — ${item.file.name}`} className={secondary}><Download size={15}/> <span className="hidden sm:inline">{t('download')}</span></button>
            {item.target === 'pdf-merge' && <div className="flex gap-1">
              <button type="button" aria-label={`${t('up')} — ${item.file.name}`} className={`${secondary} w-11`} disabled={disabled || index === 0} onClick={() => queue.move(index, -1)}><ArrowUp size={16}/></button>
              <button type="button" aria-label={`${t('down')} — ${item.file.name}`} className={`${secondary} w-11`} disabled={disabled || index === queue.files.length - 1} onClick={() => queue.move(index, 1)}><ArrowDown size={16}/></button>
            </div>}
            <button className={`${secondary} w-11`} aria-label={`${t('remove')} — ${item.file.name}`} disabled={disabled} onClick={() => queue.remove(item.id)}><X size={16}/></button>
          </div>
          {(item.target === 'jpg' || item.target === 'webp') && <label className="flex min-h-11 flex-wrap items-center gap-3 ps-11 text-sm text-muted">{t('quality')} {item.quality}%<input className="h-11 w-28 accent-accent" type="range" min="10" max="100" value={item.quality} disabled={disabled} onChange={e => queue.update(item.id, { quality: Number(e.target.value) })}/></label>}
          {item.target === 'pdf-split' && <label className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">{t('pages')}<input dir="ltr" value={item.range} disabled={disabled} placeholder="1, 3–5" className="min-h-11 w-32 rounded-lg border border-line bg-field px-3 text-ink" onChange={e => queue.update(item.id, { range: e.target.value })}/></label>}
          {item.status === 'processing' && <div className="mt-1 flex items-center gap-3"><div role="progressbar" aria-label={`${t('processing')} — ${item.file.name}`} aria-valuenow={Math.round(item.progress)} className="h-1.5 flex-1 overflow-hidden rounded bg-field"><motion.div className="h-full rounded bg-accent" animate={{ width: `${item.progress}%` }} transition={{ duration: reduced ? 0 : .25 }}/></div><span className="text-sm text-muted">{Math.round(item.progress)}%</span></div>}
          {(item.error || item.needsMerge) && <p role="alert" className="mt-2 text-sm text-ink">{item.needsMerge ? t('mergeError') : item.error}</p>}
        </motion.li>)}
      </ul>
      {queue.merged && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3 text-sm"><span>{t('merged')} · <bdi>{comparison(queue.merged.original, queue.merged.blob.size)}</bdi></span><button onClick={() => download(queue.merged!)} className={secondary}><Download size={15}/> {t('download')}</button></div>}
      <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-2 rounded-b-xl border-t border-line bg-panel px-3 py-2 shadow-[0_-8px_24px_#00000013] sm:px-4">
        <button onClick={onAdd} disabled={disabled} className={secondary}><Plus size={16}/> {t('add')}</button>
        <button onClick={queue.zip} disabled={disabled || !queue.outputs.length} className={`${secondary} sm:ms-auto`}><Package size={16}/> {queue.zipping ? t('zipping') : t('zip')}</button>
        <button onClick={queue.process} disabled={disabled || queue.files.every(i => i.status === 'finished')} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-bold text-on-accent hover:brightness-110 disabled:opacity-50"><Zap size={16}/> {queue.busy ? t('processing') : t('process')}</button>
      </div>
    </section>}
  </>
}
