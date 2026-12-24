import type { Page } from "@/config/formats";
import { hubOf } from "@/config/formats";
import { site } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { localePath, locales, type Locale } from "@/i18n/config";
import type { pageContent } from "./content";

/** schema.org data. It only repeats what the page itself shows. */
export function structuredData({ lang, t, page, own }: { lang: Locale; t: Dictionary; page?: Page; own: ReturnType<typeof pageContent> }) {
  const at = (slug?: string) => new URL(localePath(lang, slug), site.url).href;
  const inLanguage = locales[lang].tag;
  const name = own.name || site.name;
  const hub = page && page.type !== "hub" ? hubOf(page.kind) : undefined;
  const crumbs = [
    { name: t.nav.home, item: at() },
    ...(hub ? [{ name: t.pages[page!.kind].name, item: at(hub.slug) }] : []),
    { name, item: at(page?.slug) },
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${site.url}/#org`, name: site.name, url: site.url, logo: `${site.url}/icons/512.png` },
      { "@type": "WebSite", "@id": `${site.url}/#site`, name: site.name, alternateName: "Snap Convert", url: site.url, publisher: { "@id": `${site.url}/#org` } },
      {
        "@type": "WebApplication",
        name,
        url: at(page?.slug),
        inLanguage,
        description: own.description,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        isPartOf: { "@id": `${site.url}/#site` },
      },
      ...(page ? [{ "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })) }] : []),
      { "@type": "HowTo", name: own.howTitle, inLanguage, step: t.how.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.title, text: s.text })) },
      { "@type": "FAQPage", inLanguage, mainEntity: own.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    ],
  };
}
