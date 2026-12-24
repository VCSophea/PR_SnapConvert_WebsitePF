import { info, isOperation, needsServer, type Format, type Target } from "@/config/formats";
import { baseName, ConvertError, type Output, type Task } from "./types";

export * from "./types";

/** Converts one file. Each converter is downloaded when it is first needed. */
export async function convert(file: File, source: Format, target: Target, task: Task): Promise<Output[]> {
  const kind = info(source).kind;
  const named = (blob: Blob, format: Format = target as Format, suffix = ""): Output[] => [{ name: `${baseName(file)}${suffix}.${format}`, blob }];

  if (!isOperation(target) && needsServer(source, target)) {
    return named(await (await import("./document")).convertDocument(file, source, target, task));
  }
  if (kind === "video" || kind === "audio" || (source === "gif" && (target === "mp4" || target === "webm"))) {
    const { blob, format } = await (await import("./media")).convertMedia(file, source, target, task);
    if (target !== "compress") return named(blob, format);
    return named(blob.size < file.size ? blob : file, format, "-compressed");
  }
  if (kind === "pdf") {
    const pdf = await import("./pdf");
    if (isOperation(target)) return pdf.editPdf(file, target, task);
    if (target === "txt") return named(await pdf.pdfToText(file, task));
    return pdf.pdfToImages(file, target as "jpg" | "png" | "webp", task);
  }
  if (kind === "image") {
    if (target === "pdf") return named(await (await import("./pdf")).imagesToPdf([{ file, format: source }], task.options, task));
    const { convertImage } = await import("./image");
    if (target !== "compress") return named(await convertImage(file, source, target as Format, task.options, task.signal));
    const blob = await convertImage(file, source, source, task.options, task.signal);
    const { maxWidth, maxHeight, rotate, grayscale } = task.options;
    const changed = maxWidth || maxHeight || rotate || grayscale;
    return named(changed || blob.size < file.size ? blob : file, source, "-small");
  }
  if (kind === "data") return named(await (await import("./data")).convertData(file, source, target as Format));
  throw new ConvertError("failed");
}

/** Several files that become one: merged PDFs, or pictures in one PDF. */
export async function combine(files: { file: File; format: Format }[], task: Task): Promise<Output[]> {
  const pdf = await import("./pdf");
  const merging = files[0].format === "pdf";
  const blob = merging ? await pdf.mergePdfs(files.map((f) => f.file), task) : await pdf.imagesToPdf(files, task.options, task);
  return [{ name: merging ? "merged.pdf" : `${baseName(files[0].file)}.pdf`, blob }];
}
