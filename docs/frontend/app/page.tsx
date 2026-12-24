import type { Metadata } from 'next'
import App from '../src/App'
import { faqs } from '../src/lib/catalog'
import { FaqSchema, pageMeta } from './seo'

export const metadata: Metadata = pageMeta('SnapConvert — Free & Private File Tools', 'Convert, compress, and transform images, PDFs, media, and documents in your browser. No uploads or accounts.', '/')

export default function Home() {
  return <><FaqSchema items={faqs}/><App slug=""/></>
}
