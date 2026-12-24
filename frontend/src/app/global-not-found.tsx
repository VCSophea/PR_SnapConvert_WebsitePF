import { ArrowLeftRight } from "lucide-react";
import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { fontVariables } from "@/config/fonts";
import { site } from "@/config/site";
import { themeScript } from "@/config/theme";
import { getDictionary } from "@/i18n";
import "./globals.css";

export const metadata: Metadata = { title: `Page not found | ${site.name}`, robots: { index: false } };

export default function NotFound() {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-page font-sans text-ink">
        <PageShell lang="en" t={getDictionary("en")}>
          <main id="main" className="wrap py-24 text-center">
            <h1 className="heading text-4xl">This page doesn&apos;t exist</h1>
            <p className="mt-4 text-muted">The address may be mistyped.</p>
            <a href="/" className="btn btn-primary mt-8"><ArrowLeftRight className="size-[18px]" aria-hidden /> Go to the converter</a>
          </main>
        </PageShell>
      </body>
    </html>
  );
}
