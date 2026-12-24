import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { getDictionary } from "@/i18n";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: site.name,
    short_name: site.name,
    description: getDictionary("en").meta.description,
    start_url: "/",
    display: "standalone",
    background_color: "#0b0f19",
    theme_color: "#4f46e5",
    icons: [192, 512].flatMap((size) =>
      (["any", "maskable"] as const).map((purpose) => ({
        src: `/icons/${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose,
      })),
    ),
  };
}
