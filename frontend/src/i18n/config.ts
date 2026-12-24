/**
 * Every language the site is published in. To add one: add a line here, create
 * src/locales/<code>.json with the same keys as en.json, and register it in ./index.ts.
 */
export const locales = {
  en: { name: "English", tag: "en", og: "en_US", hint: "View this page in English" },
  km: { name: "ខ្មែរ", tag: "km", og: "km_KH", hint: "មើលទំព័រនេះជាភាសាខ្មែរ" },
  zh: { name: "简体中文", tag: "zh-Hans", og: "zh_CN", hint: "查看中文版页面" },
  th: { name: "ไทย", tag: "th", og: "th_TH", hint: "ดูหน้านี้เป็นภาษาไทย" },
  vi: { name: "Tiếng Việt", tag: "vi", og: "vi_VN", hint: "Xem trang này bằng tiếng Việt" },
  id: { name: "Indonesia", tag: "id", og: "id_ID", hint: "Lihat halaman ini dalam bahasa Indonesia" },
  hi: { name: "हिन्दी", tag: "hi", og: "hi_IN", hint: "यह पेज हिन्दी में देखें" },
  ja: { name: "日本語", tag: "ja", og: "ja_JP", hint: "このページを日本語で見る" },
  es: { name: "Español", tag: "es", og: "es_ES", hint: "Ver esta página en español" },
  pt: { name: "Português", tag: "pt", og: "pt_BR", hint: "Ver esta página em português" },
  fr: { name: "Français", tag: "fr", og: "fr_FR", hint: "Voir cette page en français" },
  ar: { name: "العربية", tag: "ar", og: "ar_AR", hint: "عرض هذه الصفحة بالعربية" },
} as const;

export type Locale = keyof typeof locales;

export const defaultLocale: Locale = "en";
export const localeCodes = Object.keys(locales) as Locale[];
export const isLocale = (value: string): value is Locale => Object.hasOwn(locales, value);
export const direction = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");

/** Public path of a page: English has no prefix. `slug` is "" for the homepage. */
export function localePath(locale: Locale, slug = "") {
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return `${prefix}${slug && `/${slug}`}` || "/";
}
