const core = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm'
const workerEntry = 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/worker.js'
type Engine = {
  send: (type: string, data: object, transfer?: Transferable[]) => Promise<unknown>
  onProgress: ((value: number) => void) | undefined
  closed: boolean
}
let engine: Promise<Engine> | undefined

async function loadEngine(): Promise<Engine> {
  // Load the package's module worker unbundled so its runtime core import
  // is preserved by both Webpack and Vite.
  const entry = URL.createObjectURL(new Blob([`import ${JSON.stringify(workerEntry)};`], { type: 'text/javascript' }))
  const worker = new Worker(entry, { type: 'module' })
  let id = 0
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (reason: unknown) => void; timer: number }>()
  const ffmpeg: Engine = {
    onProgress: undefined,
    closed: false,
    send: (type, data, transfer = []) => new Promise((resolve, reject) => {
      const key = ++id
      const timer = window.setTimeout(() => {
        worker.terminate()
        ffmpeg.closed = true
        engine = undefined
        pending.delete(key)
        reject(new Error('The media engine timed out. Try a shorter file or check your connection.'))
      }, 210_000)
      pending.set(key, { resolve, reject, timer })
      worker.postMessage({ id: key, type, data }, transfer)
    }),
  }
  worker.onmessage = ({ data: message }) => {
    if (message.type === 'PROGRESS') { ffmpeg.onProgress?.(message.data.progress); return }
    const task = pending.get(message.id)
    if (!task) return
    pending.delete(message.id)
    window.clearTimeout(task.timer)
    if (message.type === 'ERROR') task.reject(new Error(String(message.data)))
    else task.resolve(message.data)
  }
  worker.onerror = () => {
    for (const task of pending.values()) {
      window.clearTimeout(task.timer)
      task.reject(new Error('The media engine could not run. Check your browser or connection.'))
    }
    pending.clear()
    worker.terminate()
    ffmpeg.closed = true
    engine = undefined
  }
  try {
    await ffmpeg.send('LOAD', { coreURL: `${core}/ffmpeg-core.js`, wasmURL: `${core}/ffmpeg-core.wasm` })
    return ffmpeg
  } catch (error) {
    worker.terminate()
    throw error
  } finally {
    URL.revokeObjectURL(entry)
  }
}

export async function convertMedia(file: File, format: 'mp3' | 'wav', progress: (value: number) => void) {
  const ffmpeg = await (engine ??= loadEngine().catch(error => { engine = undefined; throw error }))
  const report = (value: number) => { if (Number.isFinite(value)) progress(Math.max(12, Math.min(95, value * 85 + 12))) }
  const input = `source.${file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '') || 'media'}`
  const output = `result.${format}`
  ffmpeg.onProgress = report
  try {
    const data = new Uint8Array(await file.arrayBuffer())
    await ffmpeg.send('WRITE_FILE', { path: input, data }, [data.buffer])
    const result = await ffmpeg.send('EXEC', { args: ['-i', input, '-map', '0:a:0', '-vn', '-c:a', format === 'mp3' ? 'libmp3lame' : 'pcm_s16le', output], timeout: 180_000 })
    if (result !== 0) throw new Error('Audio extraction failed. Check that the file has a supported audio track.')
    const audio = await ffmpeg.send('READ_FILE', { path: output, encoding: 'binary' })
    if (!(audio instanceof Uint8Array)) throw new Error('No audio was produced.')
    return new Blob([new Uint8Array(audio)], { type: format === 'mp3' ? 'audio/mpeg' : 'audio/wav' })
  } finally {
    ffmpeg.onProgress = undefined
    if (!ffmpeg.closed) await Promise.allSettled([ffmpeg.send('DELETE_FILE', { path: input }), ffmpeg.send('DELETE_FILE', { path: output })])
  }
}
