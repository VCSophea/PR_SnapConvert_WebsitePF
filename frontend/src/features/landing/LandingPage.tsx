import { ArrowRight, ChevronDown, ChevronRight, CircleCheck, Download, FilePlus2, House, Layers, MonitorSmartphone, ShieldCheck, SlidersHorizontal, Zap } from "lucide-react";
import Link from "next/link";
import Script from "next/script";
import { AdBanner } from "@/components/AdBanner";
import { JsonLd } from "@/components/JsonLd";
import { KindIcon } from "@/components/KindIcon";
import { PageShell } from "@/components/PageShell";
import { Tilt } from "@/components/Tilt";
import { adsLive, pageScripts } from "@/config/ads";
import { compare } from "@/config/facts";
import { aliases, formatName, hubOf, info, kinds, pairNames, pages, readable, type Format, type Kind, type Page } from "@/config/formats";
import { getDictionary, type Dictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { fill } from "@/i18n/fill";
import { Converter } from "../converter/Converter";
import { pageContent } from "./content";
import { structuredData } from "./structuredData";
import { ToolSearch, type Entry } from "./ToolSearch";

const stepIcons = [FilePlus2, SlidersHorizontal, Download];
const featureIcons = [ShieldCheck, Layers, SlidersHorizontal, MonitorSmartphone];
const pageName = (page: Page, t: Dictionary) => (page.type === "pair" ? fill(t.tools.name, pairNames(page)) : t.pages[page.id].name);

/** The homepage and every category, tool and format page, in every language. */
export function LandingPage({ lang, page }: { lang: Locale; page?: Page }) {
  const t = getDictionary(lang);
  const own = pageContent(t, page);
  const hub = page && page.type !== "hub" ? hubOf(page.kind) : undefined;
  const from = page && (page.type === "pair" ? [page.from] : page.type === "tool" ? page.from : readable(page.kind));
  const to = page && page.type !== "hub" ? page.to : undefined;
  // The conversions the cube shows.
  const flow = page && (page.type === "pair" ? [page] : page.type === "tool" ? page.from.slice(0, 4).map((f) => ({ from: f, to: f })) : pages.filter((p) => p.type === "pair").filter((p) => p.kind === page.kind).slice(0, 4)).map((p): [Format, Format] => [p.from, p.to]);

  return (
    <PageShell lang={lang} t={t} slug={page?.slug}>
      <JsonLd data={structuredData({ lang, t, page, own })} />
      <Tilt />
      <main id="main">
        <section aria-labelledby="hero-title" data-page={page?.kind} className="relative isolate overflow-hidden pt-7 pb-10 sm:pt-11">
          <div aria-hidden className="hero-bg pointer-events-none absolute inset-0 -z-10" />
          <div className="wrap text-center">
            {page ? (
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-center gap-1.5 text-sm font-medium text-muted">
                <Link href={localePath(lang)} className="inline-flex min-h-8 items-center gap-1.5 hover:underline"><House className="size-4" aria-hidden /> {t.nav.home}</Link>
                <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
                {hub && (
                  <>
                    <Link href={localePath(lang, hub.slug)} className="inline-flex min-h-8 items-center hover:underline">{t.kinds[page.kind]}</Link>
                    <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
                  </>
                )}
                <span aria-current="page">{own.name}</span>
              </nav>
            ) : (
              <p className="kicker inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-surface/85 px-3 py-1.5 !text-xs dark:bg-soft">
                <Zap className="size-3.5" aria-hidden /> {t.hero.badge}
              </p>
            )}
            <h1 id="hero-title" className="heading mx-auto mt-4 max-w-[900px] text-[34px] sm:text-[50px] lg:text-[60px]">
              {own.title} {own.accent && <span className={`text-accent sm:block ${page ? "text-[.62em]" : ""}`}>{own.accent}</span>}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-balance text-muted sm:text-lg">{own.intro}</p>
            <Converter
              lang={lang}
              from={from}
              to={to}
              flow={flow}
              maxKb={page?.type === "tool" ? page.maxKb : undefined}
              showOptions={page?.type === "tool" && ["resize-image", "compress-to-kb", "trim-video", "trim-audio", "rotate-image", "rotate-video", "split-pdf", "rotate-pdf"].includes(page.id)}
              t={{ drop: t.drop, queue: t.queue, targets: t.targets, options: t.options, errors: t.errors, kinds: t.kinds }}
            />
            <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold">
              {t.trust.map((text) => (
                <li key={text} className="flex items-center gap-1.5"><CircleCheck className="size-4 text-accent" aria-hidden /> {text}</li>
              ))}
            </ul>
          </div>
        </section>

        <AdBanner slot="top" label={t.ad} className="px-5" />

        {page ? <PageTools page={page} t={t} lang={lang} /> : <AllTools t={t} lang={lang} />}

        <section aria-labelledby="how" className="border-y border-line bg-surface py-14 sm:py-16">
          <div className="wrap">
            <SectionTitle id="how" kicker={t.how.kicker} title={own.howTitle} />
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {t.how.steps.map((step, i) => {
                const Icon = stepIcons[i];
                return (
                  <li key={step.title} className="tilt rounded-2xl border border-line bg-page p-5 sm:p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <Tile icon={Icon} />
                      <span className="text-4xl font-extrabold text-accent/25" aria-hidden>{i + 1}</span>
                    </div>
                    <h3 className="text-lg font-bold">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {page?.type === "pair" && <About page={page} t={t} facts={own.facts} />}

        <AdBanner slot="middle" label={t.ad} className="px-5 pt-14" />

        <section aria-labelledby="why" className="wrap pt-14 sm:pt-18">
          <SectionTitle id="why" kicker={t.features.kicker} title={t.features.title} />
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {t.features.items.map((item, i) => (
              <li key={item.title} className="card tilt p-5">
                <Tile icon={featureIcons[i]} />
                <h3 className="mt-4 font-bold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="wrap flex justify-center gap-10 py-14 sm:py-18">
          <section aria-labelledby="faq" className="max-w-[752px] min-w-0 flex-1">
            <SectionTitle id="faq" kicker={t.faq.kicker} title={t.faq.title} />
            <div className="card mt-8 divide-y divide-line">
              {own.faqs.map((faq, i) => (
                <details key={faq.q} open={i === 0} className="group">
                  <summary className="flex min-h-14 items-center justify-between gap-4 rounded-2xl px-5 py-3 font-semibold hover:bg-hover">
                    <h3>{faq.q}</h3>
                    <ChevronDown className="size-[18px] shrink-0 text-accent transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="px-5 pt-1 pb-5 text-sm leading-relaxed text-muted sm:text-base">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
          <AdBanner slot="sidebar" label={t.ad} className="sticky top-6 hidden shrink-0 self-start lg:flex" />
        </div>

        <AdBanner slot="bottom" label={t.ad} className="px-5 pb-12" />
        {adsLive && pageScripts.map((src) => <Script key={src} src={src} strategy="lazyOnload" data-cfasync="false" />)}
      </main>
    </PageShell>
  );
}

type Shared = { t: Dictionary; lang: Locale };

/** What both formats are good for, in words and side by side. */
function About({ page, t, facts }: { page: Extract<Page, { type: "pair" }>; t: Dictionary; facts: { format: Format; text: string }[] }) {
  const names = pairNames(page);
  const cell = "border-t border-line px-3 py-3 sm:px-5";
  return (
    <section aria-labelledby="about" className="wrap pt-14">
      <h2 id="about" className="heading text-center text-2xl sm:text-3xl">{fill(t.pair.about, names)}</h2>
      <dl className="mt-7 grid gap-4 md:grid-cols-2">
        {facts.map(({ format, text }, i) => (
          <div key={format} className={`card tilt k-${info(format).kind} flex items-start gap-4 p-5`}>
            <dt className="k-solid grid h-12 min-w-16 shrink-0 place-items-center rounded-xl px-2 text-sm font-extrabold">{i ? names.to : names.from}</dt>
            <dd className="leading-relaxed text-muted">{text}</dd>
          </div>
        ))}
      </dl>
      <div className="card mt-4 overflow-hidden">
        <table className="w-full table-fixed text-start text-sm sm:text-base">
          <caption className="px-5 py-4 text-start text-lg font-bold">{fill(t.glance.title, names)}</caption>
          <thead>
            <tr className="bg-page">
              <td className={cell} />
              <th scope="col" className={`${cell} text-start`}>{names.from}</th>
              <th scope="col" className={`${cell} text-start text-accent`}>{names.to}</th>
            </tr>
          </thead>
          <tbody>
            {compare(page.from, page.to).map(({ key, values }) => (
              <tr key={key}>
                <th scope="row" className={`${cell} text-start font-medium text-muted`}>{t.glance[key]}</th>
                {values.map((value, i) => <td key={i} className={`${cell} font-semibold`}>{t.glance[value]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const SHOWN = 8;

/** A search over everything, and one card per kind with its most used pages. */
function AllTools({ t, lang }: Shared) {
  const entries = pages.map((p): Entry => {
    const name = pageName(p, t);
    const extra = p.type === "pair" ? `${p.from} ${p.to} ${info(p.from).also?.join(" ") ?? ""} ${info(p.to).also?.join(" ") ?? ""}` : "";
    return { href: localePath(lang, p.slug), name, kind: p.kind, words: `${name} ${p.slug} ${extra} ${aliases[p.slug]?.join(" ") ?? ""}`.toLowerCase().replaceAll("-", " ") };
  });
  return (
    <section aria-labelledby="tools" className="wrap py-14 sm:py-18">
      <SectionTitle id="tools" kicker={t.tools.kicker} title={t.tools.title} text={t.tools.text} />
      <ToolSearch entries={entries} placeholder={t.tools.search} none={t.tools.none} clear={t.nav.close}>
        <ul className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {kinds.map((kind) => {
            const list = pages.filter((p) => p.kind === kind && p.type !== "hub");
            // Some editing tools and the most searched conversions, in equal parts.
            const tools = list.filter((p) => p.type === "tool").slice(0, SHOWN / 2);
            const shown = [...tools, ...list.filter((p) => p.type === "pair").slice(0, SHOWN - tools.length)];
            const href = localePath(lang, hubOf(kind).slug);
            return (
              <li key={kind} className={`card tilt k-${kind} flex flex-col p-5`}>
                <h3>
                  <Link href={href} className="group flex items-center gap-3 text-lg font-bold">
                    <span className="k-solid grid size-12 shrink-0 place-items-center rounded-2xl shadow-lg"><KindIcon kind={kind} className="size-6" /></span>
                    {t.pages[kind].name}
                  </Link>
                </h3>
                <PageLinks list={shown} t={t} lang={lang} />
                {list.length > shown.length && (
                  <Link href={href} className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start pt-3 text-sm font-bold text-accent hover:underline">
                    {fill(t.tools.all, { count: String(list.length) })} <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </ToolSearch>
    </section>
  );
}

/** A category shows all of its pages. Other pages show the closest ones, then the other kinds. */
function PageTools({ page, t, lang }: Shared & { page: Page }) {
  const same = pages.filter((p) => p.kind === page.kind && p !== page && p.type !== "hub");
  const [tools, conversions] = [same.filter((p) => p.type === "tool"), same.filter((p) => p.type === "pair")];
  const close = (p: Page) => (page.type === "pair" && p.type === "pair" ? (p.from === page.to && p.to === page.from ? 3 : p.from === page.from ? 2 : p.to === page.to ? 1 : 0) : page.type === "tool" && p.type === "tool" ? 3 : 0);
  // The same format can also lead to another kind, such as HEIC to PDF.
  const elsewhere = page.type === "pair" ? pages.filter((p) => p.type === "pair" && p.kind !== page.kind && (p.from === page.from || p.from === page.to)) : [];
  const related = [...elsewhere, ...same].sort((a, b) => close(b) - close(a)).slice(0, 14);
  const hub = hubOf(page.kind);
  return (
    <section aria-labelledby="tools" className="wrap py-14">
      <h2 id="tools" className="heading text-center text-2xl sm:text-3xl">{page.type === "hub" ? t.tools.title : t.tools.related}</h2>
      {page.type === "hub" ? (
        <div className={`k-${page.kind} mt-7 grid gap-4`}>
          {[{ title: t.tools.edit, list: tools }, { title: t.tools.convert, list: conversions }].map(({ title, list }) => list.length > 0 && (
            <div key={title} className="card p-5">
              <h3 className="font-bold">{title}</h3>
              <PageLinks list={list} t={t} lang={lang} />
            </div>
          ))}
        </div>
      ) : (
        <div className={`k-${page.kind} text-center [&_ul]:justify-center`}>
          <PageLinks list={related} t={t} lang={lang} />
          <Link href={localePath(lang, hub.slug)} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-accent hover:underline">
            {fill(t.tools.all, { count: String(same.length + 1) })} <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
          </Link>
        </div>
      )}
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kinds.filter((kind) => kind !== page.kind).map((kind: Kind) => (
          <li key={kind} className={`k-${kind}`}>
            <Link href={localePath(lang, hubOf(kind).slug)} className="card tilt flex h-full items-center gap-3 p-3 text-sm font-bold">
              <span className="k-solid grid size-10 shrink-0 place-items-center rounded-xl"><KindIcon kind={kind} /></span>
              {t.kinds[kind]}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PageLinks({ list, t, lang }: Shared & { list: Page[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {list.map((p) => (
        <li key={p.slug}>
          <Link href={localePath(lang, p.slug)} prefetch={false} className="inline-flex min-h-10 items-center rounded-lg border border-line bg-page px-3 text-sm font-medium transition-colors hover:border-(--k) hover:bg-hover">{pageName(p, t)}</Link>
        </li>
      ))}
    </ul>
  );
}

function SectionTitle({ id, kicker, title, text }: { id: string; kicker: string; title: string; text?: string }) {
  return (
    <div className="text-center">
      <p className="kicker">{kicker}</p>
      <h2 id={id} className="heading mt-2 text-[28px] sm:text-[38px]">{title}</h2>
      {text && <p className="mt-2 text-muted">{text}</p>}
    </div>
  );
}

function Tile({ icon: Icon }: { icon: typeof Zap }) {
  return (
    <span className="grid size-11 place-items-center rounded-xl bg-soft text-accent">
      <Icon className="size-[21px]" aria-hidden />
    </span>
  );
}
