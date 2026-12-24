"use client";

import { Globe, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { isLocale, localePath, locales, type Locale } from "@/i18n/config";

const KEY = "language-hint-closed";

/** Stops the offer for good. Also called when the visitor picks a language in the menu. */
export function stopLanguageHint() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Nothing to remember it in.
  }
}

/**
 * Offers the visitor's own language instead of redirecting to it: forced redirects
 * would stop Google, which crawls from the US, from seeing the other languages.
 */
export function LanguageHint({ lang, slug, close }: { lang: Locale; slug: string; close: string }) {
  const [offer, setOffer] = useState<Locale | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      return;
    }
    const wanted = navigator.languages.map((tag) => tag.split("-")[0].toLowerCase()).find(isLocale);
    if (!wanted || wanted === lang) return;
    setOffer(wanted);
    // Get out of the way once the visitor starts using the page, or soon anyway: on phones it covers the main button.
    const hide = () => setOffer(null);
    const timer = setTimeout(hide, 8000);
    window.addEventListener("scroll", hide, { once: true, passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", hide);
    };
  }, [lang]);

  function dismiss() {
    setOffer(null);
    stopLanguageHint();
  }

  if (!offer) return null;
  return (
    <div className="card fixed inset-x-4 bottom-4 z-30 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-1 ps-4 shadow-xl">
      <Link
        href={localePath(offer, slug)}
        scroll={false}
        prefetch={false}
        onClick={dismiss}
        lang={locales[offer].tag}
        dir="auto"
        className="flex min-h-12 items-center gap-2 text-sm font-semibold text-accent hover:underline"
      >
        <Globe className="size-4 shrink-0" aria-hidden />
        {locales[offer].hint}
      </Link>
      <button type="button" onClick={dismiss} aria-label={close} className="btn size-11 px-0 text-muted hover:bg-hover">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
