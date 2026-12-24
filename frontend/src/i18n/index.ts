import ar from "@/locales/ar.json";
import en from "@/locales/en.json";
import es from "@/locales/es.json";
import fr from "@/locales/fr.json";
import hi from "@/locales/hi.json";
import id from "@/locales/id.json";
import ja from "@/locales/ja.json";
import km from "@/locales/km.json";
import pt from "@/locales/pt.json";
import th from "@/locales/th.json";
import vi from "@/locales/vi.json";
import zh from "@/locales/zh.json";
import type { Locale } from "./config";

/** English defines the shape: a locale file with a missing key fails the build. */
export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = { ar, en, es, fr, hi, id, ja, km, pt, th, vi, zh };

/** Server only: client components receive just the strings they need as props. */
export const getDictionary = (locale: Locale) => dictionaries[locale];
