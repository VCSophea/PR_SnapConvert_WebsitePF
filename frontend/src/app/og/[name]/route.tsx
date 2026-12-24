import { ImageResponse } from "next/og";
import { LogoMark } from "@/components/LogoMark";
import { kinds, pageBySlug, pages, type Kind } from "@/config/formats";
import { site } from "@/config/site";
import { pageContent } from "@/features/landing/content";
import { getDictionary } from "@/i18n";

export const dynamicParams = false;
export const generateStaticParams = () => ["home", ...pages.map((page) => page.slug)].map((name) => ({ name: `${name}.png` }));

const colors: Record<Kind | "home", string> = { home: "#3730a3", image: "#155e75", video: "#5b21b6", audio: "#9d174d", pdf: "#9f1239", document: "#065f46", data: "#92400e" };

/** Share images, shared by all languages: the renderer can't shape Khmer, Hindi or Arabic text. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const page = pageBySlug.get((await params).name.replace(".png", ""));
  const t = getDictionary("en");
  const { title, accent, intro } = pageContent(t, page);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: 72, color: "#f1f5f9", background: `linear-gradient(150deg, ${colors[page?.kind ?? "home"]} 0%, #101624 60%, #0b0f19 100%)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40 }}>
          <LogoMark size={72} />
          {site.name}
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 88, lineHeight: 1.12, letterSpacing: -3 }}>
          <div>{title}</div>
          <div style={{ color: "#c7d2fe", fontSize: accent ? 64 : 38, letterSpacing: -1, lineHeight: 1.3, marginTop: 12 }}>{accent || intro}</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#cbd5e1" }}>{kinds.map((kind) => t.kinds[kind]).join("  ·  ")}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
