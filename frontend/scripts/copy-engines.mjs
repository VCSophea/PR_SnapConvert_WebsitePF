// Puts the converters that browsers load on demand into public/engines, so no other company's server is involved.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const root = new URL("../", import.meta.url);
const at = (path) => new URL(path, root);
rmSync(at("public/engines"), { recursive: true, force: true });
mkdirSync(at("public/engines/ffmpeg"), { recursive: true });
cpSync(at("node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.js"), at("public/engines/ffmpeg/ffmpeg-core.js"));
// Not named .gz, because some servers announce those as compressed and the browser would then unpack it twice.
writeFileSync(at("public/engines/ffmpeg/ffmpeg-core.bin"), gzipSync(readFileSync(at("node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.wasm")), { level: 9 }));
cpSync(at("engines/ffmpeg-worker.js"), at("public/engines/ffmpeg/worker.js"));
cpSync(at("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs"), at("public/engines/pdf/worker.mjs"));
for (const folder of ["cmaps", "standard_fonts", "wasm"]) cpSync(at(`node_modules/pdfjs-dist/${folder}`), at(`public/engines/pdf/${folder}`), { recursive: true });
console.log("Converters copied to public/engines.");
