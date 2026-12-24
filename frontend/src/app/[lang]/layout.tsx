import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import Script from "next/script";
import type { ReactNode } from "react";
import { adsenseClient } from "@/config/ads";
import { fontVariables } from "@/config/fonts";
import { site } from "@/config/site";
import { themeScript } from "@/config/theme";
import { direction, isLocale, locales } from "@/i18n/config";
import "../globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  applicationName: site.name,
  appleWebApp: { title: site.name },
  // Listing any icon here turns off the automatic link to icon.svg. favicon.ico is always linked.
  icons: {
    icon: { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
    apple: "/icons/180.png",
  },
  // Google Search Console: paste its HTML-tag code into NEXT_PUBLIC_GOOGLE_VERIFICATION.
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION || undefined },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
};

type Props = { children: ReactNode; params: Promise<{ lang: string }> };

export default async function RootLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={locales[lang].tag} dir={direction(lang)} className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-page font-sans text-ink">
        {children}
        {adsenseClient && (
          <Script
            async
            strategy="lazyOnload"
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
          />
        )}
      </body>
    </html>
  );
}
