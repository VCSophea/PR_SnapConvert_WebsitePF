import { useRef, useState, type RefObject } from 'react'
import { ArrowUpRight, CloudUpload, Plus } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useLocale } from '../lib/i18n'

export default function UniversalDropzone({ onFiles, onSample, accept, disabled, detail, input }: {
  onFiles: (files: File[]) => void; onSample?: () => void; accept: string; disabled: boolean; detail?: string; input: RefObject<HTMLInputElement | null>
}) {
  const { t } = useLocale()
  const depth = useRef(0)
  const [over, setOver] = useState(false)
  const reduced = useReducedMotion()
  return <motion.div
    animate={{ scale: over && !reduced ? 1.012 : 1 }}
    onDragEnter={e => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) { depth.current++; if (!disabled) setOver(true) } }}
    onDragLeave={e => { e.preventDefault(); depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false) }}
    onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = disabled ? 'none' : 'copy' }}
    onDrop={e => { e.preventDefault(); depth.current = 0; setOver(false); if (!disabled) onFiles(Array.from(e.dataTransfer.files)) }}
    className={`relative flex min-h-[174px] flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-4 text-center transition-colors ${over ? 'border-accent bg-field shadow-[0_0_30px_color-mix(in_srgb,var(--signal)_24%,transparent)]' : 'border-accent/45 bg-panel'}`}>
    <div className="mb-2 grid size-10 place-items-center rounded-xl border border-accent/25 bg-signal/10 text-accent"><CloudUpload size={22} strokeWidth={1.7}/></div>
    <h2 className="font-display text-xl leading-snug font-bold">{over ? t('release') : t('drop')}</h2>
    <p className="mt-0.5 text-sm text-muted">{detail ? <bdi>{detail}</bdi> : t('formats')}</p>
    <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
      <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-bold text-on-accent transition hover:brightness-110 disabled:opacity-50"><Plus size={17}/> {t('choose')}</button>
      {onSample && <button type="button" disabled={disabled} onClick={onSample} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted hover:text-ink disabled:opacity-50">{t('sample')} <ArrowUpRight size={14}/></button>}
    </div>
    <input ref={input} type="file" multiple accept={accept} hidden onChange={e => { onFiles(Array.from(e.target.files ?? [])); e.target.value = '' }}/>
  </motion.div>
}
