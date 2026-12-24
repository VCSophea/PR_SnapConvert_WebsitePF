"use client";

import { Check, ChevronDown, Globe } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { localeCodes, localePath, locales, type Locale } from "@/i18n/config";
import { stopLanguageHint } from "./LanguageHint";

interface Props {
  lang: Locale;
  label: string;
  /** The current page without its language prefix, e.g. "jpg-to-png". */
  slug: string;
}

/** Real links to each translation, so search engines can follow them too. */
export function LanguageMenu({ lang, label, slug }: Props) {
  const menu = useRef<HTMLDetailsElement>(null);
  // Loads a language when the pointer reaches it, instead of all twelve when the menu opens.
  const [aimed, setAimed] = useState<Locale | null>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const el = menu.current;
      if (!el?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        el.querySelector("summary")?.focus();
      } else if (el.contains(event.target as Node)) return;
      el.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={menu} className="group relative">
      <summary aria-label={`${label}: ${locales[lang].name}`} className="btn btn-outline px-3">
        <Globe className="size-4" aria-hidden />
        <span className="uppercase">{lang}</span>
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="card absolute end-0 top-full z-20 mt-2 grid w-72 max-w-[calc(100vw-2.5rem)] grid-cols-2 gap-0.5 p-2 shadow-xl max-sm:-end-13">
        {localeCodes.map((code) => (
          <li key={code}>
            <Link
              href={localePath(code, slug)}
              scroll={false}
              prefetch={aimed === code ? null : false}
              onPointerEnter={() => setAimed(code)}
              onFocus={() => setAimed(code)}
              onClick={stopLanguageHint}
              hrefLang={locales[code].tag}
              lang={locales[code].tag}
              aria-current={code === lang ? "true" : undefined}
              className={`flex min-h-11 items-center justify-between rounded-lg px-3 text-sm font-medium hover:bg-hover ${code === lang ? "bg-soft text-accent" : ""}`}
            >
              {locales[code].name}
              {code === lang && <Check className="size-4" aria-hidden />}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
