import type { Format } from "@/config/formats";
import { ConvertError, type Options } from "./types";

const MAX_SIDE = 16_384;
const MAX_PIXELS = 100_000_000;
const opaque = new Set<Format>(["jpg", "bmp", "pdf"]);

type Picture = { source: CanvasImageSource; width: number; height: number; close?: () => void };

async function viaImg(blob: Blob): Promise<Picture> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** An SVG without its own size gets the one from its viewBox. Small ones are drawn larger: they stay sharp. */
async function svg(file: File): Promise<Picture> {
  const root = new DOMParser().parseFromString(await file.text(), "image/svg+xml").documentElement;
  if (root.nodeName !== "svg") throw new ConvertError("damaged");
  const box = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  const size = (name: string, fallback: number) => {
    const value = root.getAttribute(name) ?? "";
    return /^[\d.]+(px)?$/.test(value) ? parseFloat(value) : fallback;
  };
  let width = size("width", box?.[2] || 512);
  let height = size("height", box?.[3] || 512);
  if (!box) root.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const scale = Math.max(1, 1024 / Math.max(width, height));
  [width, height] = [Math.round(width * scale), Math.round(height * scale)];
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  const picture = await viaImg(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
  return { ...picture, width, height };
}

const fromBitmap = (bitmap: ImageBitmap): Picture => ({ source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() });

async function decode(file: File, format: Format): Promise<Picture> {
  try {
    if (format === "svg") return await svg(file);
    if (format === "tiff") {
      const UTIF = await import("utif2");
      const data = await file.arrayBuffer();
      const page = UTIF.decode(data).find((ifd) => ifd.t256);
      if (!page) throw new ConvertError("damaged");
      UTIF.decodeImage(data, page);
      const canvas = makeCanvas(page.width, page.height);
      context(canvas).putImageData(new ImageData(new Uint8ClampedArray(UTIF.toRGBA8(page)), page.width, page.height), 0, 0);
      return { source: canvas, width: page.width, height: page.height };
    }
    try {
      return fromBitmap(await createImageBitmap(file, { imageOrientation: "from-image" }));
    } catch {
      if (format !== "heic") return await viaImg(file);
      const { heicTo } = await import("heic-to");
      return fromBitmap(await heicTo({ blob: file, type: "bitmap" }));
    }
  } catch (error) {
    throw error instanceof ConvertError ? error : new ConvertError("damaged");
  }
}

export function makeCanvas(width: number, height: number) {
  if (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) throw new ConvertError("memory");
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: false });
  if (!ctx) throw new ConvertError("memory");
  return ctx;
}

export async function draw(file: File, format: Format, target: Format, options: Options) {
  const picture = await decode(file, format);
  try {
    let { width, height } = picture;
    if (!width || !height) throw new ConvertError("damaged");
    const turned = options.rotate % 180 !== 0;
    const [w, h] = turned ? [height, width] : [width, height];
    const scale = Math.min(1, options.maxWidth ? options.maxWidth / w : 1, options.maxHeight ? options.maxHeight / h : 1);
    [width, height] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    const canvas = turned ? makeCanvas(height, width) : makeCanvas(width, height);
    const ctx = context(canvas);
    if (opaque.has(target)) {
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (options.grayscale) ctx.filter = "grayscale(1)";
    ctx.imageSmoothingQuality = "high";
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((options.rotate * Math.PI) / 180);
    ctx.drawImage(picture.source, -width / 2, -height / 2, width, height);
    ctx.resetTransform();
    if (options.grayscale && ctx.filter !== "grayscale(1)") {
      // Safari has no canvas filters.
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        pixels.data.fill(0.2126 * pixels.data[i] + 0.7152 * pixels.data[i + 1] + 0.0722 * pixels.data[i + 2], i, i + 3);
      }
      ctx.putImageData(pixels, 0, 0);
    }
    return canvas;
  } finally {
    picture.close?.();
  }
}

export const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new ConvertError("memory"))), type, quality));

function inWorker(type: "webp" | "avif" | "gif" | "png8", canvas: HTMLCanvasElement, quality: number, signal: AbortSignal) {
  const { data, width, height } = context(canvas).getImageData(0, 0, canvas.width, canvas.height);
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const worker = new Worker(new URL("./encode.worker.ts", import.meta.url), { type: "module" });
    const end = (finish: () => void) => {
      worker.terminate();
      signal.removeEventListener("abort", stop);
      finish();
    };
    const stop = () => end(() => reject(signal.reason));
    signal.addEventListener("abort", stop);
    worker.onmessage = (e: MessageEvent<ArrayBuffer | null>) => end(() => (e.data ? resolve(e.data) : reject(new ConvertError("failed"))));
    worker.onerror = () => end(() => reject(new ConvertError("network")));
    worker.postMessage({ type, data: data.buffer, width, height, quality }, [data.buffer]);
  });
}

function bmp(canvas: HTMLCanvasElement) {
  const { width, height } = canvas;
  const { data } = context(canvas).getImageData(0, 0, width, height);
  const row = Math.ceil((width * 3) / 4) * 4;
  const view = new DataView(new ArrayBuffer(54 + row * height));
  view.setUint16(0, 0x424d);
  view.setUint32(2, view.byteLength, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, row * height, true);
  const out = new Uint8Array(view.buffer);
  for (let y = 0; y < height; y++) {
    let at = 54 + (height - 1 - y) * row;
    for (let i = y * width * 4, end = i + width * 4; i < end; i += 4) {
      out[at++] = data[i + 2];
      out[at++] = data[i + 1];
      out[at++] = data[i];
    }
  }
  return new Blob([out], { type: "image/bmp" });
}

/** One icon file with every size browsers and Windows ask for. */
async function ico(canvas: HTMLCanvasElement) {
  const sizes = [16, 32, 48, 64, 128, 256];
  const images = await Promise.all(sizes.map(async (size) => {
    const icon = makeCanvas(size, size);
    const ctx = context(icon);
    const scale = size / Math.max(canvas.width, canvas.height);
    const [w, h] = [canvas.width * scale, canvas.height * scale];
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, (size - w) / 2, (size - h) / 2, w, h);
    return new Uint8Array(await (await toBlob(icon, "image/png")).arrayBuffer());
  }));
  const head = new DataView(new ArrayBuffer(6 + 16 * sizes.length));
  head.setUint16(2, 1, true);
  head.setUint16(4, sizes.length, true);
  let offset = head.byteLength;
  images.forEach((image, i) => {
    const at = 6 + i * 16;
    head.setUint8(at, sizes[i] % 256);
    head.setUint8(at + 1, sizes[i] % 256);
    head.setUint16(at + 4, 1, true);
    head.setUint16(at + 6, 32, true);
    head.setUint32(at + 8, image.length, true);
    head.setUint32(at + 12, offset, true);
    offset += image.length;
  });
  return new Blob([head.buffer, ...images], { type: "image/x-icon" });
}

export async function encode(canvas: HTMLCanvasElement, target: Format, quality: number, signal: AbortSignal): Promise<Blob> {
  switch (target) {
    case "jpg":
      return toBlob(canvas, "image/jpeg", quality / 100);
    case "png":
      return quality < 100 ? new Blob([await inWorker("png8", canvas, quality, signal)], { type: "image/png" }) : toBlob(canvas, "image/png");
    case "webp": {
      // Safari can't write WebP and quietly returns a PNG.
      const blob = await toBlob(canvas, "image/webp", quality / 100);
      return blob.type === "image/webp" ? blob : new Blob([await inWorker("webp", canvas, quality, signal)], { type: "image/webp" });
    }
    case "avif":
    case "gif":
      return new Blob([await inWorker(target, canvas, quality, signal)], { type: `image/${target}` });
    case "bmp":
      return bmp(canvas);
    case "ico":
      return ico(canvas);
    case "tiff": {
      const UTIF = await import("utif2");
      const { data } = context(canvas).getImageData(0, 0, canvas.width, canvas.height);
      return new Blob([UTIF.encodeImage(new Uint8Array(data.buffer), canvas.width, canvas.height)], { type: "image/tiff" });
    }
    default:
      throw new ConvertError("failed");
  }
}

/** The best quality that fits. When even the lowest is too large, the picture gets smaller in steps. */
async function encodeWithin(canvas: HTMLCanvasElement, target: Format, quality: number, limit: number, signal: AbortSignal) {
  for (;;) {
    let best = await encode(canvas, target, quality, signal);
    if (best.size <= limit) return best;
    let [low, high] = [10, quality];
    const lowest = await encode(canvas, target, low, signal);
    signal.throwIfAborted();
    if (lowest.size <= limit) {
      best = lowest;
      while (high - low > 4) {
        const middle = Math.round((low + high) / 2);
        const blob = await encode(canvas, target, middle, signal);
        signal.throwIfAborted();
        if (blob.size <= limit) [best, low] = [blob, middle];
        else high = middle;
      }
      return best;
    }
    const scale = Math.min(0.9, Math.max(0.4, Math.sqrt(limit / lowest.size)));
    if (canvas.width * scale < 16 || canvas.height * scale < 16) return lowest;
    const smaller = makeCanvas(canvas.width * scale, canvas.height * scale);
    const ctx = context(smaller);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
    canvas = smaller;
  }
}

export async function convertImage(file: File, source: Format, target: Format, options: Options, signal: AbortSignal) {
  const canvas = await draw(file, source, target, options);
  signal.throwIfAborted();
  // A PNG stays exact unless the visitor asked for a smaller one of the same format.
  const quality = target === "png" && source !== "png" ? 100 : options.quality;
  try {
    // Forms count 1 KB as 1000 or 1024 bytes. 1000 fits both.
    if (options.maxKb && source === target) return await encodeWithin(canvas, target, quality, options.maxKb * 1000, signal);
    return await encode(canvas, target, quality, signal);
  } finally {
    canvas.width = canvas.height = 0; // Safari keeps the memory otherwise
  }
}
