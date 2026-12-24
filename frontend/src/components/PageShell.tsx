import type { ReactNode } from "react";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { FeedbackButton } from "@/features/feedback/FeedbackButton";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { LanguageHint } from "./LanguageHint";

interface Props {
  lang: Locale;
  t: Dictionary;
  /** The page without its language prefix. Empty for the homepage. */
  slug?: string;
  children: ReactNode;
}

export function PageShell({ lang, t, slug = "", children }: Props) {
  return (
    <>
      <a href="#main" className="btn btn-primary sr-only z-50 focus:not-sr-only focus:fixed focus:start-4 focus:top-4">
        {t.nav.skip}
      </a>
      <Header lang={lang} t={t} slug={slug} />
      {children}
      <Footer lang={lang} t={t} />
      <FeedbackButton
        t={t.feedback}
        errors={{ limited: t.errors.limited, network: t.errors.network }}
        close={t.nav.close}
      />
      <LanguageHint lang={lang} slug={slug} close={t.nav.close} />
    </>
  );
}
