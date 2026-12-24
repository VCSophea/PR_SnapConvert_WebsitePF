import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { NextConfig } from "next";
import { aliases, pages } from "./src/config/formats";

const legal = "terms-of-service|privacy-policy|dmca|contact";
const slugs = `${pages.map((page) => page.slug).join("|")}|${legal}`;

// Part of the converters' addresses, so that after an update no browser mixes old cached files with new ones.
const engines = createHash("sha256");
for (const file of ["engines/ffmpeg-worker.js", "scripts/copy-engines.mjs", "node_modules/@ffmpeg/core/package.json", "node_modules/pdfjs-dist/package.json"]) engines.update(readFileSync(file));

const config: NextConfig = {
  env: { ENGINES_VERSION: engines.digest("hex").slice(0, 10) },
  output: "standalone",
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  // English lives at the root (/jpg-to-png), other languages under a prefix
  // (/km/jpg-to-png). Internally every page is app/[lang]/….
  async redirects() {
    return [
      { source: "/en", destination: "/", permanent: true },
      { source: "/en/:path*", destination: "/:path*", permanent: true },
      ...Object.entries(aliases).flatMap(([slug, names]) => [
        { source: `/:alias(${names.join("|")})`, destination: `/${slug}`, permanent: true },
        { source: `/:lang([a-z]{2})/:alias(${names.join("|")})`, destination: `/:lang/${slug}`, permanent: true },
      ]),
      // The legal text exists in English only.
      { source: `/:lang([a-z]{2})/:page(${legal})`, destination: "/:page", permanent: false },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/en" },
        { source: `/:slug(${slugs})`, destination: "/en/:slug" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
        ],
      },
      // The converters are large and change only with a new version of the site.
      { source: "/engines/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    ];
  },
};

export default config;
