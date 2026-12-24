import type { ReactNode } from "react";
import { PageShell } from "@/components/PageShell";
import { site } from "@/config/site";
import { getDictionary } from "@/i18n";

// The legal text is kept in one language so there is only one binding version.
export const dynamicParams = false;
export const generateStaticParams = () => [{ lang: "en" }];

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <PageShell lang="en" t={getDictionary("en")}>
      <main id="main" className="prose-legal mx-auto w-full max-w-2xl px-5 py-14">
        {children}
        <p className="!mt-12 border-t border-line pt-4 text-sm">Last updated {site.legalUpdated}</p>
      </main>
    </PageShell>
  );
}
