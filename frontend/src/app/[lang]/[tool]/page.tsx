import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageBySlug, pages } from "@/config/formats";
import { pageMetadata } from "@/config/metadata";
import { pageContent } from "@/features/landing/content";
import { LandingPage } from "@/features/landing/LandingPage";
import { getDictionary } from "@/i18n";
import { localeCodes, type Locale } from "@/i18n/config";

type Props = { params: Promise<{ lang: string; tool: string }> };

// /jpg-to-png, /km/jpg-to-png, … as static pages. Anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => localeCodes.flatMap((lang) => pages.map(({ slug }) => ({ lang, tool: slug })));

async function read(params: Props["params"]) {
  const { lang, tool } = await params;
  const page = pageBySlug.get(tool);
  if (!page) notFound();
  return { lang: lang as Locale, page };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, page } = await read(params);
  const { metaTitle, description } = pageContent(getDictionary(lang), page);
  return pageMetadata({ lang, slug: page.slug, title: metaTitle, description, image: page.slug });
}

export default async function ToolPage({ params }: Props) {
  return <LandingPage {...await read(params)} />;
}
