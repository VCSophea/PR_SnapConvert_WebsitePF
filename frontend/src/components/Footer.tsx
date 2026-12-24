import Link from "next/link";
import { formatName, pages } from "@/config/formats";
import { site } from "@/config/site";
import type { Dictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { fill } from "@/i18n/fill";
import { Brand } from "./Brand";

export function Footer({ lang, t }: { lang: Locale; t: Dictionary }) {
  const legal = [
    ["/terms-of-service", t.footer.terms],
    ["/privacy-policy", t.footer.privacy],
    ["/dmca", t.footer.dmca],
    ["/contact", t.footer.contact],
  ];
  const link = "flex min-h-11 items-center hover:underline sm:min-h-8";
  return (
    <footer className="mt-auto border-t border-line bg-surface py-10 text-sm">
      <div className="wrap">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
          <div>
            <Brand lang={lang} />
            <p className="mt-2 max-w-xs leading-relaxed text-muted">{t.footer.about}</p>
          </div>
          <nav aria-labelledby="footer-tools">
            <h2 id="footer-tools" className="font-bold">{t.tools.popular}</h2>
            <ul className="mt-1 text-muted">
              {pages.map((p) => p.type === "pair" && p.popular && (
                <li key={p.slug}>
                  <Link href={localePath(lang, p.slug)} prefetch={false} className={link}>{fill(t.tools.name, { from: formatName(p.from), to: formatName(p.to) })}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-labelledby="footer-kinds">
            <h2 id="footer-kinds" className="font-bold">{t.tools.more}</h2>
            <ul className="mt-1 text-muted">
              {pages.map((p) => p.type !== "pair" && (
                <li key={p.slug}>
                  <Link href={localePath(lang, p.slug)} prefetch={false} className={link}>{t.pages[p.id].name}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-labelledby="footer-legal">
            <h2 id="footer-legal" className="font-bold">{t.footer.legal}</h2>
            <ul className="mt-1 text-muted">
              {legal.map(([href, label]) => (
                <li key={href}>
                  {/* English-only pages: a plain link, because <html lang> changes. */}
                  <a href={href} hrefLang="en" className={link}>{label}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="mt-8 border-t border-line pt-5 leading-relaxed text-muted">
          © {new Date().getFullYear()} {site.name}. {t.footer.notice}
        </p>
      </div>
    </footer>
  );
}
