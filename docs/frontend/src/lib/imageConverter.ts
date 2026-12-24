export type ImageFormat = 'png' | 'jpg' | 'webp'
export async function convertImage(file: Blob, format: ImageFormat, quality = 82): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 32_000_000) {
      throw new Error('This image exceeds the 32 megapixel limit or has no dimensions.')
    }
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable in this browser.')
    if (format === 'jpg') {
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(image, 0, 0)
    const mime = `image/${format === 'jpg' ? 'jpeg' : format}`
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob?.type === mime ? resolve(blob) : reject(new Error('This browser cannot encode that format.')), mime, quality / 100),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}
