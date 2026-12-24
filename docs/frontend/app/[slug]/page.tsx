import { notFound } from 'next/navigation'
import App from '../../src/App'
import { legal, toolFaq, tools } from '../../src/lib/catalog'
import { FaqSchema, pageMeta } from '../seo'

type Props = { params: Promise<{ slug: string }> }
const legalKeys = Object.keys(legal) as (keyof typeof legal)[]
export const dynamicParams = false
export function generateStaticParams() {
  return [...tools.map(tool => tool.slug), ...legalKeys].map(slug => ({ slug }))
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const tool = tools.find(item => item.slug === slug)
  if (tool) return pageMeta(tool.title, `${tool.description} Free and processed locally in your browser.`, `/${slug}/`)
  const key = legalKeys.find(item => item === slug)
  if (!key) return notFound()
  return pageMeta(legal[key].title, legal[key].text, `/${slug}/`)
}
export default async function ToolPage({ params }: Props) {
  const { slug } = await params
  const tool = tools.find(item => item.slug === slug)
  if (!tool && !legalKeys.some(key => key === slug)) return notFound()
  return <>{tool && <FaqSchema items={toolFaq(tool)}/>}<App slug={slug} contactEmail={process.env.CONTACT_EMAIL}/></>
}
