import { convertImage, type ImageFormat } from './imageConverter'

export default async function svgToPng(file: File, format: ImageFormat = 'png', quality = 82) {
  const source = await file.text()
  const xml = new DOMParser().parseFromString(source, 'image/svg+xml')
  if (xml.documentElement.localName !== 'svg' || xml.querySelector('parsererror')) throw new Error('This file is not a valid SVG.')
  // Decode as an image, never insert uploaded markup into the page DOM.
  return convertImage(new Blob([source], { type: 'image/svg+xml' }), format, quality)
}
