import type { Metadata } from 'next'

export function pageMeta(title: string, description: string, path: string): Metadata {
  const url = process.env.SITE_URL ? new URL(path, process.env.SITE_URL).href : undefined
  const socialTitle = path === '/' ? title : `${title} | SnapConvert`
  return {
    title, description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: { type: 'website', title: socialTitle, description, url, siteName: 'SnapConvert' },
    twitter: { card: 'summary', title: socialTitle, description },
  }
}
export function FaqSchema({ items }: { items: [string, string][] }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}/>
}
