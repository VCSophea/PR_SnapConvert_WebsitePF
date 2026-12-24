import type { Metadata } from "next";
import { localeCodes, localePath, locales, type Locale } from "@/i18n/config";
import { site } from "./site";

/** Each translation points to all the others, which is how Google picks the right one to show. */
export const languageUrls = (slug = "") => ({
  ...Object.fromEntries(localeCodes.map((code) => [locales[code].tag, new URL(localePath(code, slug), site.url).href])),
  "x-default": new URL(localePath("en", slug), site.url).href,
});

interface Page {
  lang: Locale;
  slug?: string;
  title: string;
  description: string;
  image?: string;
  /** False for pages that exist in English only. */
  translated?: boolean;
}

export function pageMetadata({ lang, slug = "", title, description, image = "home", translated = true }: Page): Metadata {
  const url = new URL(localePath(lang, slug), site.url).href;
  const images = [{ url: `/og/${image}.png`, width: 1200, height: 630, alt: title }];
  const fullTitle = `${title} | ${site.name}`;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: url, languages: translated ? languageUrls(slug) : undefined },
    openGraph: {
      type: "website",
      siteName: site.name,
      url,
      title: fullTitle,
      description,
      images,
      locale: locales[lang].og,
      alternateLocale: translated ? localeCodes.filter((c) => c !== lang).map((c) => locales[c].og) : undefined,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  };
}
