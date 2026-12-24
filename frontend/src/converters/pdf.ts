import type { PDFDocument as PdfLibDocument, PDFImage } from "pdf-lib";
import type { Format, Operation } from "@/config/formats";
import { context, draw, encode, makeCanvas, toBlob } from "./image";
import { baseName, ConvertError, type Options, type Output, type Task } from "./types";

const PDF = "application/pdf";
const pdfBlob = async (doc: PdfLibDocument) => new Blob([(await doc.save({ useObjectStreams: true })) as Uint8Array<ArrayBuffer>], { type: PDF });

/** "1-3, 5" → [0, 1, 2, 4]. Empty means every page. */
export function parsePages(text: string, count: number): number[] {
  if (!text.trim()) return Array.from({ length: count }, (_, i) => i);
  const wanted: number[] = [];
  for (const part of text.replace(/[–—]/g, "-").split(/[,،、;\s]+/).filter(Boolean)) {
    const match = /^(\d+)(?:-(\d+)?)?$/.exec(part);
    if (!match) throw new ConvertError("pages");
    const from = Number(match[1]);
    const to = match[2] ? Number(match[2]) : part.endsWith("-") ? count : from;
    if (from < 1 || to < from || from > count) throw new ConvertError("pages");
    for (let page = from; page <= Math.min(to, count); page++) wanted.push(page - 1);
  }
  return wanted;
}

async function open(file: File) {
  const { PDFDocument, EncryptedPDFError } = await import("pdf-lib");
  try {
    const doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    if (!doc.getPageCount()) throw new Error("no pages"); // a broken file often only shows it here
    return doc;
  } catch (error) {
    throw new ConvertError(error instanceof EncryptedPDFError || /encrypt/i.test(String(error)) ? "protected" : "damaged");
  }
}

export async function mergePdfs(files: File[], task: Task): Promise<Blob> {
  if (files.length < 2) throw new ConvertError("needTwo");
  const { PDFDocument } = await import("pdf-lib");
  const merged = await PDFDocument.create();
  for (const [i, file] of files.entries()) {
    task.signal.throwIfAborted();
    const doc = await open(file);
    for (const page of await merged.copyPages(doc, doc.getPageIndices())) merged.addPage(page);
    task.progress((i + 1) / (files.length + 1));
  }
  return pdfBlob(merged);
}

async function pick(source: PdfLibDocument, pages: number[]) {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  for (const page of await doc.copyPages(source, pages)) doc.addPage(page);
  return pdfBlob(doc);
}

export async function editPdf(file: File, operation: Operation, task: Task): Promise<Output[]> {
  const { options } = task;
  const name = baseName(file);
  const doc = await open(file);
  if (operation === "split") {
    const pages = parsePages(options.pages, doc.getPageCount());
    if (!options.separate) return [{ name: `${name}-pages.pdf`, blob: await pick(doc, pages) }];
    const out: Output[] = [];
    for (const page of pages) {
      task.signal.throwIfAborted();
      out.push({ name: `${name}-${page + 1}.pdf`, blob: await pick(doc, [page]) });
      task.progress(out.length / pages.length);
    }
    return out;
  }
  if (operation === "rotate") {
    const { degrees } = await import("pdf-lib");
    for (const page of parsePages(options.pages, doc.getPageCount()).map((i) => doc.getPage(i))) {
      page.setRotation(degrees((page.getRotation().angle + (options.rotate || 90)) % 360));
    }
    return [{ name: `${name}-rotated.pdf`, blob: await pdfBlob(doc) }];
  }
  await shrinkPictures(doc, task);
  const blob = await pdfBlob(doc);
  // Some files can't get any smaller. Then the original is the best answer.
  return [{ name: `${name}-compressed.pdf`, blob: blob.size < file.size ? blob : file }];
}

/** Pictures make PDFs heavy. They are saved again, smaller; the text stays text. */
async function shrinkPictures(doc: PdfLibDocument, task: Task) {
  const { decodePDFRawStream, PDFArray, PDFName, PDFNumber, PDFRawStream } = await import("pdf-lib");
  const [side, quality] = { high: [2200, 0.8], medium: [1600, 0.68], small: [1100, 0.5] }[task.options.level];
  const name = (key: string) => PDFName.of(key);
  const streams = doc.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.lookup(name("Subtype")) === name("Image"));
  for (const [i, [ref, object]] of streams.entries()) {
    task.signal.throwIfAborted();
    task.progress(i / streams.length);
    if (!(object instanceof PDFRawStream) || object.contents.length < 20_000) continue;
    const { dict } = object;
    if (dict.has(name("ImageMask")) || dict.has(name("Decode")) || dict.has(name("Mask"))) continue;
    let filter = dict.lookup(name("Filter"));
    if (filter instanceof PDFArray && filter.size() === 1) filter = filter.lookup(0);
    const width = dict.lookupMaybe(name("Width"), PDFNumber)?.asNumber() ?? 0;
    const height = dict.lookupMaybe(name("Height"), PDFNumber)?.asNumber() ?? 0;
    const space = dict.lookup(name("ColorSpace"));
    const profile = space instanceof PDFArray && space.lookup(0) === name("ICCBased") ? space.lookup(1) : undefined;
    const colours = space === name("DeviceRGB") ? 3 : space === name("DeviceGray") ? 1 : profile instanceof PDFRawStream ? profile.dict.lookupMaybe(name("N"), PDFNumber)?.asNumber() : 0;
    if (colours !== 3 && colours !== 1) continue;
    try {
      let picture: ImageBitmap;
      if (filter === name("DCTDecode")) {
        picture = await createImageBitmap(new Blob([object.contents as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }), { imageOrientation: "none" });
      } else if (filter === name("FlateDecode") && !dict.has(name("DecodeParms")) && dict.lookupMaybe(name("BitsPerComponent"), PDFNumber)?.asNumber() === 8) {
        const raw = decodePDFRawStream(object).decode();
        if (raw.length < width * height * colours) continue;
        const pixels = new ImageData(width, height);
        for (let p = 0; p < width * height; p++) {
          for (let c = 0; c < 3; c++) pixels.data[p * 4 + c] = raw[p * colours + (colours === 3 ? c : 0)];
          pixels.data[p * 4 + 3] = 255;
        }
        picture = await createImageBitmap(pixels);
      } else continue;
      const scale = Math.min(1, side / Math.max(picture.width, picture.height));
      const canvas = makeCanvas(picture.width * scale, picture.height * scale);
      const ctx = context(canvas);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
      picture.close();
      const bytes = new Uint8Array(await (await toBlob(canvas, "image/jpeg", quality)).arrayBuffer());
      if (bytes.length > object.contents.length * 0.9) continue;
      const smaller = dict.clone(doc.context);
      for (const [key, value] of [["Filter", name("DCTDecode")], ["ColorSpace", name("DeviceRGB")], ["Width", PDFNumber.of(canvas.width)], ["Height", PDFNumber.of(canvas.height)], ["BitsPerComponent", PDFNumber.of(8)], ["Length", PDFNumber.of(bytes.length)]] as const) smaller.set(name(key), value);
      smaller.delete(name("DecodeParms"));
      doc.context.assign(ref, PDFRawStream.of(smaller, bytes));
    } catch {
      // An unusual picture stays as it was.
    }
  }
}

export async function imagesToPdf(files: { file: File; format: Format }[], options: Options, task: Task): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  for (const [i, { file, format }] of files.entries()) {
    task.signal.throwIfAborted();
    const canvas = await draw(file, format, "pdf", options);
    const image: PDFImage = await doc.embedJpg(await (await encode(canvas, "jpg", options.quality, task.signal)).arrayBuffer());
    canvas.width = canvas.height = 0;
    if (options.pageSize === "a4") {
      const [w, h] = image.width > image.height ? [841.89, 595.28] : [595.28, 841.89];
      const margin = 24;
      const scale = Math.min((w - 2 * margin) / image.width, (h - 2 * margin) / image.height);
      const [iw, ih] = [image.width * scale, image.height * scale];
      doc.addPage([w, h]).drawImage(image, { x: (w - iw) / 2, y: (h - ih) / 2, width: iw, height: ih });
    } else {
      // 96 pixels to the inch, and never larger than PDF programs accept.
      const scale = Math.min(0.75, 14_400 / Math.max(image.width, image.height));
      const size: [number, number] = [image.width * scale, image.height * scale];
      doc.addPage(size).drawImage(image, { x: 0, y: 0, width: size[0], height: size[1] });
    }
    task.progress((i + 1) / (files.length + 1));
  }
  return pdfBlob(doc);
}

async function openViewer(file: File) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = `/engines/pdf/worker.mjs?v=${process.env.ENGINES_VERSION}`;
  const loading = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()), cMapUrl: "/engines/pdf/cmaps/", cMapPacked: true,
    standardFontDataUrl: "/engines/pdf/standard_fonts/", wasmUrl: "/engines/pdf/wasm/",
  });
  try {
    return { loading, doc: await loading.promise };
  } catch (error) {
    void loading.destroy();
    throw new ConvertError((error as Error)?.name === "PasswordException" ? "protected" : "damaged");
  }
}

export async function pdfToImages(file: File, target: "jpg" | "png" | "webp", task: Task): Promise<Output[]> {
  const { loading, doc } = await openViewer(file);
  try {
    const pages = parsePages(task.options.pages, doc.numPages);
    const out: Output[] = [];
    for (const index of pages) {
      task.signal.throwIfAborted();
      const page = await doc.getPage(index + 1);
      const viewport = page.getViewport({ scale: task.options.dpi / 72 });
      const canvas = makeCanvas(viewport.width, viewport.height);
      await page.render({ canvas, canvasContext: context(canvas), viewport, background: "#ffffff" }).promise;
      const blob = await encode(canvas, target, target === "png" ? 100 : task.options.quality, task.signal);
      canvas.width = canvas.height = 0;
      page.cleanup();
      out.push({ name: pages.length > 1 ? `${baseName(file)}-${index + 1}.${target}` : `${baseName(file)}.${target}`, blob });
      task.progress(out.length / pages.length);
    }
    return out;
  } finally {
    void loading.destroy();
  }
}

export async function pdfToText(file: File, task: Task): Promise<Blob> {
  const { loading, doc } = await openViewer(file);
  try {
    const out: string[] = [];
    for (const index of parsePages(task.options.pages, doc.numPages)) {
      task.signal.throwIfAborted();
      const { items } = await (await doc.getPage(index + 1)).getTextContent();
      out.push(items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""));
      task.progress(out.length / doc.numPages);
    }
    // A scan is a picture of text: there is nothing to copy out.
    if (!out.join("").trim()) throw new ConvertError("damaged");
    return new Blob([out.join("\n\n")], { type: "text/plain" });
  } finally {
    void loading.destroy();
  }
}
