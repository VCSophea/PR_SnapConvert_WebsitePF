import { PDFDocument, StandardFonts } from 'pdf-lib'

const blob = async (doc: PDFDocument) => new Blob([new Uint8Array(await doc.save({ useObjectStreams: true }))], { type: 'application/pdf' })

export async function mergePdfs(files: File[], progress: (value: number) => void) {
  const result = await PDFDocument.create()
  for (const [index, file] of files.entries()) {
    const doc = await PDFDocument.load(await file.arrayBuffer())
    for (const page of await result.copyPages(doc, doc.getPageIndices())) result.addPage(page)
    progress((index + 1) / files.length * 85)
  }
  return blob(result)
}

export async function compressPdf(file: File) {
  const result = await blob(await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false }))
  return result.size < file.size ? result : file
}

export async function splitPdf(file: File, range: string) {
  const source = await PDFDocument.load(await file.arrayBuffer())
  const pages = new Set<number>()
  for (const part of (range.trim() || `1-${source.getPageCount()}`).split(',')) {
    const match = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part.trim())
    if (!match) throw new Error('Enter pages like 1, 3–5.')
    const start = Number(match[1]), end = Number(match[2] || match[1])
    if (start < 1 || end < start || end > source.getPageCount()) throw new Error(`Select pages from 1 to ${source.getPageCount()}.`)
    for (let i = start; i <= end; i++) pages.add(i - 1)
  }
  const result = await PDFDocument.create()
  for (const page of await result.copyPages(source, [...pages])) result.addPage(page)
  return blob(result)
}

export async function textToPdf(file: File) {
  if (file.size > 512_000) throw new Error('Text to PDF supports files up to 512 KB.')
  const source = (await file.text()).replace(/\t/g, '    ')
  const result = await PDFDocument.create()
  const font = await result.embedFont(StandardFonts.Courier)
  let page = result.addPage([595, 842])
  let y = 790
  for (const paragraph of source.split(/\r\n|\r|\n/)) {
    for (const line of paragraph.match(/.{1,82}/gu) ?? ['']) {
      if (y < 50) { page = result.addPage([595, 842]); y = 790 }
      try { page.drawText(line, { x: 45, y, font, size: 10 }) }
      catch { throw new Error('This tool supports Western European text only (WinAnsi).') }
      y -= 15
    }
  }
  return blob(result)
}
