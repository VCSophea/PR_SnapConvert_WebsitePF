import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { zlibSync } from "fflate";

interface Job {
  type: "webp" | "avif" | "gif" | "png8";
  data: ArrayBuffer;
  width: number;
  height: number;
  quality: number;
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function chunk(name: string, body: Uint8Array) {
  const out = new Uint8Array(12 + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i);
  out.set(body, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < 8 + body.length; i++) crc = crcTable[(crc ^ out[i]) & 255] ^ (crc >>> 8);
  view.setUint32(8 + body.length, (crc ^ 0xffffffff) >>> 0);
  return out;
}

/** A PNG with at most 256 colours: usually a third of the size, and hard to tell apart. */
function png8({ data, width, height, quality }: Job) {
  const rgba = new Uint8ClampedArray(data);
  let clear = false;
  for (let i = 3; i < rgba.length && !clear; i += 4) clear = rgba[i] < 255;
  const format = clear ? "rgba4444" : "rgb565";
  const palette = quantize(rgba, Math.max(16, Math.round(2.56 * quality)), { format });
  const index = applyPalette(rgba, palette, format);
  const rows = new Uint8Array((width + 1) * height);
  for (let y = 0; y < height; y++) rows.set(index.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  const head = new DataView(new ArrayBuffer(13));
  head.setUint32(0, width);
  head.setUint32(4, height);
  head.setUint8(8, 8);
  head.setUint8(9, 3);
  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk("IHDR", new Uint8Array(head.buffer)),
    chunk("PLTE", Uint8Array.from(palette.flatMap((c) => c.slice(0, 3)))),
    ...(clear ? [chunk("tRNS", Uint8Array.from(palette.map((c) => c[3] ?? 255)))] : []),
    chunk("IDAT", zlibSync(rows, { level: 9 })),
    chunk("IEND", new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out.buffer;
}

function gif({ data, width, height }: Job) {
  const rgba = new Uint8ClampedArray(data);
  let clear = false;
  for (let i = 3; i < rgba.length && !clear; i += 4) clear = rgba[i] < 128;
  const format = clear ? "rgba4444" : "rgb565";
  const palette = quantize(rgba, 256, { format, oneBitAlpha: clear });
  const encoder = GIFEncoder();
  const transparentIndex = clear ? palette.findIndex((c) => c[3] === 0) : -1;
  encoder.writeFrame(applyPalette(rgba, palette, format), width, height, { palette, transparent: transparentIndex >= 0, transparentIndex: Math.max(0, transparentIndex) });
  encoder.finish();
  return encoder.bytes().slice().buffer;
}

/** The package's own encode() also bundles a multi-core version whose two files load each other, which freezes the build. */
async function avif({ data, width, height, quality }: Job) {
  const [{ default: load }, { defaultOptions }] = await Promise.all([import("@jsquash/avif/codec/enc/avif_enc.js"), import("@jsquash/avif/meta.js")]);
  const encoder = await load({ noInitialRun: true });
  const out = encoder.encode(new Uint8Array(data), width, height, { ...defaultOptions, quality, speed: 8 });
  if (!out) throw new Error("avif");
  return out.slice().buffer as ArrayBuffer;
}

async function run(job: Job): Promise<ArrayBuffer> {
  if (job.type === "png8") return png8(job);
  if (job.type === "gif") return gif(job);
  const image = new ImageData(new Uint8ClampedArray(job.data), job.width, job.height);
  if (job.type === "webp") return (await import("@jsquash/webp/encode")).default(image, { quality: job.quality });
  return avif(job);
}

self.onmessage = async (e: MessageEvent<Job>) => {
  try {
    const result = await run(e.data);
    self.postMessage(result, { transfer: [result] });
  } catch {
    self.postMessage(null);
  }
};
