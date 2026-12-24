import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../src/index.css'

export const metadata: Metadata = {
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  title: { default: 'SnapConvert — Free & Private File Tools', template: '%s | SnapConvert' },
  description: 'Convert and compress images, PDFs, audio, video, and text in your browser without uploading your files.',
  icons: '/snapconvert.svg',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
