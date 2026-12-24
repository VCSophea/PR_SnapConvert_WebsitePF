import type { MetadataRoute } from "next";
import { languageUrls } from "@/config/metadata";
import { pages } from "@/config/formats";
import { site } from "@/config/site";
import { localeCodes, localePath } from "@/i18n/config";

export default function sitemap(): MetadataRoute.Sitemap {
  const translated = ["", ...pages.map((page) => page.slug)].flatMap((slug) =>
    localeCodes.map((lang) => ({
      url: new URL(localePath(lang, slug), site.url).href,
      alternates: { languages: languageUrls(slug) },
    })),
  );
  const legal = ["terms-of-service", "privacy-policy", "dmca", "contact"].map((slug) => ({ url: `${site.url}/${slug}` }));
  return [...translated, ...legal];
}
