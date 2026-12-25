import ar from "@/locales/ar.json";
import cs from "@/locales/cs.json";
import de from "@/locales/de.json";
import el from "@/locales/el.json";
import en from "@/locales/en.json";
import es from "@/locales/es.json";
import fr from "@/locales/fr.json";
import hi from "@/locales/hi.json";
import id from "@/locales/id.json";
import it from "@/locales/it.json";
import ja from "@/locales/ja.json";
import jv from "@/locales/jv.json";
import km from "@/locales/km.json";
import ko from "@/locales/ko.json";
import ms from "@/locales/ms.json";
import nl from "@/locales/nl.json";
import pl from "@/locales/pl.json";
import pt from "@/locales/pt.json";
import ro from "@/locales/ro.json";
import ru from "@/locales/ru.json";
import th from "@/locales/th.json";
import tr from "@/locales/tr.json";
import uk from "@/locales/uk.json";
import vi from "@/locales/vi.json";
import zh from "@/locales/zh.json";
import type { Locale } from "./config";

/** English defines the shape: a locale file with a missing key fails the build. */
export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = {
  ar, cs, de, el, en, es, fr, hi, id, it, ja, jv, km, ko, ms, nl, pl, pt, ro, ru, th, tr, uk, vi, zh,
};

/** Server only: client components receive just the strings they need as props. */
export const getDictionary = (locale: Locale) => dictionaries[locale];
