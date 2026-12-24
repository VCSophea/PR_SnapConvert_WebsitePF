import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { Brand } from "./Brand";
import { LanguageMenu } from "./LanguageMenu";
import { KindNav } from "./KindNav";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ lang, t, slug }: { lang: Locale; t: Dictionary; slug: string }) {
  return (
    <header className="relative z-20 border-b border-line bg-surface/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-x-3 px-5 sm:px-8">
        <Brand lang={lang} />
        <div className="flex min-h-[60px] items-center gap-2">
          <LanguageMenu lang={lang} label={t.nav.language} slug={slug} />
          <ThemeToggle label={t.nav.theme} />
        </div>
      </div>
      <KindNav lang={lang} slug={slug} label={t.tools.kicker} names={t.kinds} />
    </header>
  );
}
