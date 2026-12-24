import type { Metadata } from "next";
import { pageMetadata } from "@/config/metadata";
import { LandingPage } from "@/features/landing/LandingPage";
import { getDictionary } from "@/i18n";
import { localeCodes, type Locale } from "@/i18n/config";

type Props = { params: Promise<{ lang: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => localeCodes.map((lang) => ({ lang }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  return pageMetadata({ lang, ...getDictionary(lang).meta });
}

export default async function Home({ params }: Props) {
  return <LandingPage lang={(await params).lang as Locale} />;
}
