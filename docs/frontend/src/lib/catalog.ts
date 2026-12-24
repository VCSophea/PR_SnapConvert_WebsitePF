export const categories = ['All Tools', 'Image Tools', 'PDF Tools', 'Media', 'Documents', 'Converters'] as const
export type Category = typeof categories[number]
type Group = Exclude<Category, 'All Tools' | 'Converters'>
type Icon = 'image' | 'svg' | 'pdf' | 'layers' | 'audio' | 'scan' | 'split' | 'text'
export type Tool = { slug: string; title: string; group: Group; icon: Icon; description: string; convert?: boolean; popular?: boolean; accept: string; target: Target }
export type Target = 'png' | 'jpg' | 'webp' | 'pdf-compress' | 'pdf-split' | 'pdf-merge' | 'mp3' | 'wav' | 'text-pdf'
export const imageAccept = '.png,.jpg,.jpeg,.webp,.svg,.gif,.bmp,.avif'
export const mediaAccept = '.mp4,.webm,.mov,.mkv,.m4v,.mp3,.wav,.m4a,.ogg,.flac,.aac'
export const supported = `${imageAccept},.pdf,${mediaAccept},.txt,.md`
export function accepts(source: string, allowed = supported) {
  return allowed.split(',').filter(ext => !source || ext === source || source === '.jpg' && ext === '.jpeg').join(',')
}
export function targetsFor(ext: string, tool?: Tool): Target[] {
  if (tool && !tool.accept.split(',').includes(ext)) return []
  if (tool?.target === 'webp') return ['webp', 'jpg', 'png']
  if (tool?.slug === 'svg-to-png') return ['png', 'jpg', 'webp']
  if (tool?.target === 'mp3') return ['mp3', 'wav']
  if (tool) return [tool.target]
  if (imageAccept.split(',').includes(ext)) return ext === '.svg' ? ['png', 'jpg', 'webp'] : ext === '.webp' ? ['jpg', 'png', 'webp'] : ['webp', 'jpg', 'png']
  if (mediaAccept.split(',').includes(ext)) return ['mp3', 'wav']
  if (ext === '.pdf') return ['pdf-compress', 'pdf-split', 'pdf-merge']
  if (ext === '.txt' || ext === '.md') return ['text-pdf']
  return []
}
export const targetLabels: Record<Target, string> = { png: 'PNG', jpg: 'JPG', webp: 'WebP', 'pdf-compress': 'PDF · Optimize', 'pdf-split': 'PDF · Extract', 'pdf-merge': 'PDF · Merge', mp3: 'MP3', wav: 'WAV', 'text-pdf': 'PDF' }
export const tools: Tool[] = [
  { slug: 'image-compressor', title: 'Image Compressor', group: 'Image Tools', icon: 'image', description: 'Shrink JPG, PNG, and WebP images without sacrificing the details that matter.', popular: true, accept: imageAccept, target: 'webp' },
  { slug: 'svg-to-png', title: 'SVG to PNG', group: 'Image Tools', icon: 'svg', description: 'Turn vector artwork into crisp, transparent PNGs ready to use anywhere.', convert: true, accept: '.svg', target: 'png' },
  { slug: 'pdf-merger', title: 'PDF Merger', group: 'PDF Tools', icon: 'layers', description: 'Combine multiple PDF documents into one file, in the order you choose.', popular: true, accept: '.pdf', target: 'pdf-merge' },
  { slug: 'pdf-compressor', title: 'PDF Compressor', group: 'PDF Tools', icon: 'pdf', description: 'Optimize PDF file structure for easier sharing and storage.', accept: '.pdf', target: 'pdf-compress' },
  { slug: 'video-to-mp3', title: 'Video to MP3', group: 'Media', icon: 'audio', description: 'Extract the audio from a video clip and save it as MP3 or WAV.', convert: true, accept: mediaAccept, target: 'mp3' },
  { slug: 'webp-to-jpg', title: 'WebP to JPG', group: 'Image Tools', icon: 'scan', description: 'Convert WebP images to universally compatible JPEG files.', convert: true, accept: '.webp', target: 'jpg' },
  { slug: 'pdf-splitter', title: 'PDF Splitter', group: 'PDF Tools', icon: 'split', description: 'Save just the pages you need from a larger PDF document.', accept: '.pdf', target: 'pdf-split' },
  { slug: 'text-to-pdf', title: 'Text to PDF', group: 'Documents', icon: 'text', description: 'Make shareable, paginated PDFs from plain text and Markdown source files.', convert: true, accept: '.txt,.md', target: 'text-pdf' },
]
export const legal = {
  'privacy-policy': { title: 'Privacy Policy', text: 'Files selected for conversion are read and processed on your device. SnapConvert does not send them to an upload endpoint or keep a copy. Your theme and language preferences may be saved in this browser. Media conversion downloads the FFmpeg engine when first used; this request contains no file contents. Your hosting provider and font provider may receive standard connection information.' },
  'terms-of-service': { title: 'Terms of Service', text: 'Only process files you own or have permission to use. The tools are provided as-is. Keep your original files and review the output before using it. Browser capabilities and available memory determine which files can be processed.' },
  dmca: { title: 'DMCA', text: 'SnapConvert creates no public library of user uploads. If material on the site itself infringes your copyright, contact the site operator with the work, the exact URL, your contact details, and any statements required under applicable law.' },
  contact: { title: 'Contact', text: 'For bugs and compatibility issues, include the tool name, browser, input format, and error message. Do not send confidential files.' },
}
export const faqs: [string, string][] = [
  ['Do my files leave my device?', 'No. SnapConvert processes the files you select inside your browser. The media engine is downloaded on demand, but your media stays on your device.'],
  ['Is SnapConvert free to use?', 'Yes. You can use the tools without an account or subscription. Your browser’s available memory determines practical batch sizes.'],
  ['What file formats are supported?', 'The toolbox supports JPG, PNG, WebP, SVG, GIF, BMP, AVIF, PDF, common video and audio formats, and TXT and Markdown source. Animated images are exported as stills.'],
  ['Can I convert multiple files at once?', 'Yes. Add several files to the queue, choose each output format, and process the batch. You can download the results separately or together in a ZIP.'],
]
export function toolFaq(tool: Tool): [string, string][] {
  const extra: Record<string, [string, string]> = {
    'pdf-compress': ['Will every PDF get smaller?', 'No. This lossless pass optimizes the PDF structure without lowering image quality. Already optimized PDFs and image-heavy scans may not shrink.'],
    'pdf-merge': ['Can I change the page order?', 'Yes. Move PDFs up or down in the queue before merging. The pages within each PDF stay in their original order.'],
    'pdf-split': ['How do I select pages?', 'Enter a page range such as 1–3 or a list such as 1, 4, 6. Leave the field blank to keep every page.'],
    'mp3': ['Which audio outputs are available?', 'Select MP3 for a smaller file or WAV for uncompressed audio. Your source must contain an audio track.'],
  }
  return [extra[tool.target] ?? [`How do I use ${tool.title}?`, 'Choose a supported file, adjust available output settings, select Convert files, then download the result.'], faqs[0], faqs[1]]
}
