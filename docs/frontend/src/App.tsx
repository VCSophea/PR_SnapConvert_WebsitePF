'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, AudioLines, ChevronDown, FileText, Globe2, Grid2X2, Image, LockKeyhole, Moon, Repeat2, ShieldCheck, Sparkles, Sun, Zap } from 'lucide-react'
import UniversalDropzone from './components/UniversalDropzone'
import ConversionQueue, { useConversionQueue } from './components/ConversionQueue'
import ToolCard3D from './components/ToolCard3D'
import AdBanner from './components/AdBanner'
import { accepts, categories, legal, supported, targetLabels, targetsFor, toolFaq, tools, type Category, type Target, type Tool } from './lib/catalog'
import { languages, LocaleContext, useLocale, type Language } from './lib/i18n'

const legalKeys = Object.keys(legal) as (keyof typeof legal)[]
const filters = [Grid2X2, Image, FileText, AudioLines, FileText, Repeat2]
const shell = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8 lg:px-10'
const chip = 'inline-flex items-center gap-2 rounded-full border border-accent/25 bg-signal/10 px-3 py-1 text-xs font-bold tracking-[.10em] text-accent uppercase'

function Wordmark() {
  return <a href="/" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md" aria-label="SnapConvert">
    <span className="grid size-8 place-items-center rounded-[9px] bg-accent text-on-accent"><Zap size={18} strokeWidth={2.5} fill="currentColor"/></span>
    <span lang="en" dir="ltr" className="font-display text-[20px] font-bold tracking-[-.06em]">Snap<span className="text-accent">Convert</span></span>
  </a>
}

function FAQ({ items }: { items: [string, string][] }) {
  const { t } = useLocale()
  return <section id="faq" className="scroll-mt-24 py-8">
    <h2 className="font-display text-2xl font-bold">{t('faq')}</h2>
    <div className="mt-5 grid gap-2.5">
      {items.map(([question, answer]) => <details className="group rounded-xl border border-line bg-panel px-4" key={question}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-3 text-sm font-bold [&::-webkit-details-marker]:hidden">{question}<ChevronDown size={18} className="shrink-0 text-accent transition-transform group-open:rotate-180"/></summary>
        <p className="pb-4 text-sm leading-6 text-muted">{answer}</p>
      </details>)}
    </div>
  </section>
}

function Studio({ tool }: { tool?: Tool }) {
  const { t, categoryLabel, toolCopy, targetLabel } = useLocale()
  const allowed = tool?.accept ?? supported
  const [source, setSource] = useState(() => allowed.includes(',') ? '' : allowed)
  const [target, setTarget] = useState<Target | ''>(tool?.target ?? '')
  const input = useRef<HTMLInputElement>(null)
  const queue = useConversionQueue(tool, source, target)
  const busy = queue.busy || queue.zipping
  const sourceList = allowed.split(',').filter(ext => ext !== '.jpeg')
  const available = (value: string) => [...new Set(accepts(value, allowed).split(',').flatMap(ext => targetsFor(ext, tool)))]
  const outputList = available(source)
  const accepted = accepts(source, allowed).split(',').filter(ext => !target || targetsFor(ext, tool).includes(target))
  const copy = tool ? toolCopy(tool) : null
  const selectClass = 'min-h-11 w-full min-w-0 rounded-lg border border-line bg-field px-2.5 text-sm font-bold text-ink hover:border-accent/60'
  return <section id="convert" aria-label={t('studio')} className="scroll-mt-20">
    <div className="relative isolate mb-3 grid items-center gap-4 overflow-hidden rounded-2xl border border-line bg-panel p-4 sm:p-6 lg:grid-cols-[1.1fr_1fr] lg:gap-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_100%_45%,color-mix(in_srgb,var(--signal)_25%,transparent),transparent_65%)]"/>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(var(--accent)_0.7px,transparent_0.7px)] bg-size-[18px_18px] opacity-15 [mask-image:linear-gradient(to_left,black,transparent_60%)]"/>
      <div>
        <p className={chip}><Sparkles size={13}/> {tool ? categoryLabel(tool.group) : t('studio')}</p>
        <h1 className="mt-2 font-display text-[clamp(1.85rem,4vw,3.25rem)] leading-[1.16] font-bold tracking-[-.045em]">{copy?.title ?? t('headline')}</h1>
        <p className="mt-1.5 max-w-[56ch] text-sm leading-6 text-muted sm:text-base">{copy?.description ?? t('intro')}</p>
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2 rounded-xl border border-line bg-base/65 p-2.5 sm:gap-3 sm:p-3.5">
        <label className="grid min-w-0 gap-1.5 text-sm font-bold text-muted">
          <span>{t('from')}</span>
          <select className={selectClass} value={source} disabled={busy || sourceList.length === 1} onChange={e => {
            const next = e.target.value
            setSource(next)
            if (target && !available(next).includes(target)) setTarget('')
          }}>
            {sourceList.length > 1 && <option value="">{t('any')}</option>}
            {sourceList.map(ext => <option value={ext} key={ext}>{ext.slice(1).toUpperCase()}</option>)}
          </select>
        </label>
        <span className="grid size-11 place-items-center rounded-lg border border-accent/25 bg-signal/10 text-accent"><ArrowRight size={18} className="rtl:rotate-180"/></span>
        <label className="grid min-w-0 gap-1.5 text-sm font-bold text-muted">
          <span>{t('to')}</span>
          <select className={selectClass} value={target} disabled={busy || outputList.length === 1} onChange={e => setTarget(e.target.value as Target | '')}>
            {(!tool || outputList.length > 1) && <option value="">{t('auto')}</option>}
            {outputList.map(format => <option value={format} key={format}>{targetLabel(format, targetLabels[format])}</option>)}
          </select>
        </label>
      </div>
    </div>
    <UniversalDropzone input={input} accept={accepted.join(',')} detail={!source && !target ? undefined : accepted.map(ext => ext.slice(1).toUpperCase()).join(' · ')} disabled={busy} onFiles={queue.add}
      onSample={!accepted.includes('.svg') ? undefined : () => queue.add([new File(['<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" rx="32" fill="#13152c"/><path d="m330 65-104 154h79l-9 115 122-166h-87l18-103z" fill="#a8aaff"/><text x="320" y="370" fill="#eef2ff" text-anchor="middle" font-family="sans-serif" font-size="22">SnapConvert</text></svg>'], 'snapconvert-sample.svg', { type: 'image/svg+xml' })])}/>
    <div className="my-2.5 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm text-muted">
      {([[ShieldCheck, 'private'], [Zap, 'device'], [LockKeyhole, 'account']] as const).map(([Icon, key]) => <span className="inline-flex items-center gap-1.5" key={key}><Icon className="text-accent" size={15}/>{t(key)}</span>)}
    </div>
    <ConversionQueue queue={queue} onAdd={() => input.current?.click()}/>
    <div className="mt-3"><AdBanner slot={tool ? 'top' : 'middle'}/></div>
  </section>
}

function Toolbox({ active, select }: { active: Category; select: (value: Category) => void }) {
  const { t, categoryLabel, lang } = useLocale()
  const visible = tools.filter(tool => active === 'All Tools' || tool.group === active || active === 'Converters' && tool.convert)
  return <section id="tools" className="mt-7 scroll-mt-20">
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <p className="flex items-center gap-2 text-sm font-bold text-accent"><span className="h-px w-5 bg-accent"/> {t('toolbox')}</p>
        <h2 className="mt-1 font-display text-3xl leading-tight font-bold">{t('explore')}</h2>
        <p className="mt-1 text-sm leading-6 text-muted">{t('purpose')}</p>
      </div>
      <span aria-live="polite" className="rounded-full border border-line bg-panel px-3 py-1 text-sm text-muted">{t('count').replace('{n}', new Intl.NumberFormat(lang).format(visible.length))}</span>
    </div>
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('toolbox')}>
      {categories.map((category, index) => {
        const Icon = filters[index]
        return <button key={category} aria-pressed={category === active} onClick={() => select(category)}
          className={`inline-flex min-h-11 items-center gap-2 rounded-[10px] border px-3 text-sm font-bold transition-colors ${active === category ? 'border-accent/45 bg-signal/15 text-accent' : 'border-line bg-panel text-muted hover:border-accent/60 hover:text-ink'}`}><Icon size={16}/>{categoryLabel(category)}</button>
      })}
    </div>
    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visible.map((tool, index) => <ToolCard3D key={tool.slug} tool={tool} index={index}/>)}</div>
  </section>
}

export default function App({ slug: supplied, contactEmail = '' }: { slug?: string; contactEmail?: string }) {
  const [language, setLanguage] = useState<Language>('en')
  useEffect(() => {
    try {
      const stored = localStorage.getItem('snapconvert-language')
      if (stored && Object.hasOwn(languages, stored)) setLanguage(stored as Language)
    } catch {}
  }, [])
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
  }, [language])
  return <LocaleContext.Provider value={language}>
    <Page supplied={supplied} contactEmail={contactEmail} changeLanguage={value => {
      setLanguage(value)
      try { localStorage.setItem('snapconvert-language', value) } catch {}
    }}/>
  </LocaleContext.Provider>
}

function Page({ supplied, contactEmail, changeLanguage }: { supplied?: string; contactEmail: string; changeLanguage: (lang: Language) => void }) {
  const { lang, t, categoryLabel, questions, toolCopy } = useLocale()
  const slug = supplied ?? (typeof window === 'undefined' ? '' : window.location.pathname.replace(/^\/|\/$/g, ''))
  const tool = tools.find(item => item.slug === slug)
  const legalPage = legalKeys.find(key => key === slug)
  const legalTitle = (key: keyof typeof legal) => key === 'dmca' ? 'DMCA' : t(key === 'contact' ? 'contact' : key === 'terms-of-service' ? 'terms' : 'privacy')
  const pageTitle = tool ? toolCopy(tool).title : legalPage ? legalTitle(legalPage) : slug ? 'Page not found' : lang === 'en' ? '' : t('studio')
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [category, setCategory] = useState<Category>('All Tools')
  useEffect(() => {
    try { if (localStorage.getItem('snapconvert-theme') === 'light') setTheme('light') } catch {}
    const filter = new URLSearchParams(location.search).get('category')
    if (categories.some(category => category === filter)) setCategory(filter as Category)
  }, [])
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} | SnapConvert` : 'SnapConvert — Free & Private File Tools'
  }, [pageTitle])
  const home = !slug
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    try { localStorage.setItem('snapconvert-theme', next) } catch {}
  }
  function switchHref(value: Category) { return home ? '#tools' : value === 'All Tools' ? '/#tools' : `/?category=${encodeURIComponent(value)}#tools` }
  const activeCategory = tool?.group ?? category
  return <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme={theme} data-category={activeCategory} className="min-h-screen bg-base font-sans text-ink">
    <a href="#main" className="sr-only z-50 rounded bg-panel p-3 focus:not-sr-only focus:fixed focus:top-2 focus:start-2">{t('skip')}</a>
    <header className="sticky top-0 z-30 border-b border-line/75 bg-base/90 backdrop-blur-md">
      <div className={`${shell} flex min-h-[62px] items-center justify-between gap-2`}>
        <Wordmark/>
        <nav aria-label={t('toolbox')} className="hidden items-center gap-4 lg:flex xl:gap-6">
          {(['All Tools', 'Image Tools', 'PDF Tools', 'Media'] as Category[]).map(value => <a key={value} href={switchHref(value)} onClick={() => home && setCategory(value)} className={`inline-flex min-h-11 items-center rounded-md text-sm font-semibold hover:text-ink ${activeCategory === value ? 'text-accent' : 'text-muted'}`}>{categoryLabel(value)}</a>)}
        </nav>
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-300 [[data-theme=light]_&]:text-emerald-800 xl:inline-flex"><span className="size-1.5 rounded-full bg-emerald-500"/> {t('device')}</span>
          <label className="relative min-w-0">
            <Globe2 size={16} className="pointer-events-none absolute start-2.5 top-3.5 hidden text-accent sm:block"/>
            <select aria-label={t('language')} value={lang} onChange={e => changeLanguage(e.target.value as Language)} className="min-h-11 w-[92px] max-w-full rounded-lg border border-line bg-panel pe-1.5 ps-2 text-sm font-bold text-ink hover:border-accent sm:w-[142px] sm:ps-8">
              {(Object.keys(languages) as Language[]).map(key => <option lang={key} key={key} value={key}>{languages[key]}</option>)}
            </select>
          </label>
          <button type="button" onClick={toggleTheme} aria-label={t('theme')} aria-pressed={theme === 'light'} className="grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-panel text-muted hover:border-accent hover:text-accent">{theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}</button>
        </div>
      </div>
    </header>
    <main id="main" className={`${shell} pt-4 sm:pt-5`}>
      {home ? <>
        <Studio/>
        <Toolbox active={category} select={setCategory}/>
        <FAQ items={questions}/>
      </> : tool ? <>
        <a href="/#tools" className="mb-1 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-accent"><ArrowLeft className="rtl:rotate-180" size={16}/> {categoryLabel('All Tools')}</a>
        <Studio key={tool.slug} tool={tool}/>
        <FAQ items={lang === 'en' ? toolFaq(tool) : questions}/>
      </> : <section className="min-h-[60vh] max-w-3xl py-10">
        <a href="/" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-accent"><ArrowLeft size={16}/> Back to home</a>
        <h1 className="mt-4 font-display text-4xl font-bold">{legalPage ? legalTitle(legalPage) : 'Page not found'}</h1>
        <p lang="en" dir="ltr" className="mt-6 text-lg leading-8 text-muted">{legalPage ? legal[legalPage].text : 'This page does not exist. Head back to the toolbox to find a conversion tool.'}</p>
        {(legalPage === 'contact' || legalPage === 'dmca') && (contactEmail ? <a className="mt-5 inline-flex min-h-11 items-center gap-2 font-bold text-accent underline" href={`mailto:${contactEmail}`}>Email the site operator <ArrowRight size={16}/></a> : <p className="mt-4 text-sm text-muted">The site operator has not configured a contact address yet.</p>)}
      </section>}
    </main>
    <footer className="border-t border-line">
      <div className={`${shell} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5`}>
        <Wordmark/>
        <nav aria-label={t('terms')} className="flex flex-wrap gap-x-4">{legalKeys.map(key => <a key={key} href={`/${key}/`} aria-current={legalPage === key ? 'page' : undefined} className="inline-flex min-h-11 items-center rounded-md text-sm text-muted hover:text-ink">{legalTitle(key)}</a>)}</nav>
        <p className="text-sm text-muted" dir="ltr">© {new Date().getFullYear()} SnapConvert</p>
      </div>
    </footer>
  </div>
}
