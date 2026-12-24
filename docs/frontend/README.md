# SnapConvert

SnapConvert is a browser-only conversion studio. Next.js generates the production HTML and metadata at build time; Vite runs the same interface in Figma Make. No database, upload API, or application server is required. The language switcher changes the interface in place and remembers the selection in the current browser; original legal copy and prerendered metadata are maintained in English.

## Run locally

1. Install Node.js 22+ and pnpm.
2. Run `pnpm install --frozen-lockfile`.
3. Run `pnpm dev:next` and open `http://localhost:3000`.
4. Set `SITE_URL` to the public HTTPS origin and `CONTACT_EMAIL` to the operator’s public email in the production build environment.
5. Run `pnpm build:next`. Publish `out/` on a static host with directory-index support.

For the Make/Vite variant, `pnpm dev` starts the local preview and `pnpm build` emits `dist/`. Only the Next.js export includes prerendered tool pages and per-page metadata.

## Application structure

```text
app/
  layout.tsx                 Next.js root layout
  page.tsx                   Home page
  [slug]/page.tsx            Static tool and legal pages
  seo.tsx                    Metadata and FAQ structured data
public/
  snapconvert.svg            App icon
src/
  App.tsx                    Shared interface and route content
  index.css                  Tailwind tokens and fonts
  main.tsx                   Vite entry point
  components/
    AdBanner.tsx
    ConversionQueue.tsx
    Hero3DCanvas.tsx
    ToolCard3D.tsx
    UniversalDropzone.tsx
  lib/
    catalog.ts               Tool, route, and FAQ definitions
    i18n.ts                  Interface dictionaries
    imageConverter.ts        Canvas encoders
    svgToPng.ts              Isolated SVG image decoding
    pdfTools.ts              Merge, optimize, extract, and text-to-PDF
    mediaConverter.ts        On-demand FFmpeg.wasm
index.html                   Vite shell
next.config.mjs              Static export settings
postcss.config.mjs           Tailwind integration for Next.js
tsconfig.json                Preview type checking
tsconfig.next.json           Next.js type checking
vite.config.ts               Make preview configuration
package.json
pnpm-lock.yaml
```

Files and results live in the active page only. The optional theme preference is stored in the browser. Media tools download a pinned single-thread FFmpeg core from jsDelivr when first used. Static hosts enforcing a CSP must account for the core fetch, blob-based module URLs, WebAssembly, and worker loading; self-host the core if your deployment cannot use jsDelivr.

PDF compression is a lossless structure pass and keeps the original when it would not shrink. Text-to-PDF prints source text using the built-in WinAnsi font; it does not render Markdown or convert Office files. Browser memory and codec support affect conversion. Before launch, review the legal copy for your organization and jurisdiction, configure the contact address, and replace reserved ad slots only if you intend to load an ad network.
