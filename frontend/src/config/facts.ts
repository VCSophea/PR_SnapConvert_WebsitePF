import { info, type Format } from "./formats";

type Size = "small" | "medium" | "large";

/** What the comparison table on format pages shows. [size, opens almost everywhere, keeps full quality or is easy to edit, see-through areas] */
const traits: Partial<Record<Format, [Size, boolean, boolean, boolean?]>> = {
  jpg: ["small", true, false, false], jfif: ["small", false, false, false], png: ["large", true, true, true], webp: ["small", false, false, true], avif: ["small", false, false, true],
  heic: ["small", false, false, false], gif: ["medium", true, false, true], svg: ["small", false, true, true], bmp: ["large", false, true, false], tiff: ["large", false, true, true], ico: ["small", false, true, true],
  mp4: ["small", true, false], mov: ["medium", false, false], webm: ["small", false, false], mkv: ["medium", false, false], avi: ["large", false, false],
  wmv: ["medium", false, false], flv: ["medium", false, false], "3gp": ["small", false, false], mpg: ["large", false, false], ts: ["large", false, false],
  mp3: ["small", true, false], wav: ["large", true, true], m4a: ["small", true, false], aac: ["small", false, false], ogg: ["small", false, false], opus: ["small", false, false],
  flac: ["large", false, true], aiff: ["large", false, true], wma: ["small", false, false], amr: ["small", false, false], m4r: ["small", false, false],
  pdf: ["medium", true, false], docx: ["small", true, true], doc: ["medium", true, true], odt: ["small", false, true], rtf: ["medium", true, true], txt: ["small", true, true],
  xlsx: ["small", true, true], xls: ["medium", true, true], ods: ["small", false, true], pptx: ["medium", true, true], ppt: ["medium", true, true], odp: ["medium", false, true],
  csv: ["small", true, true], tsv: ["small", false, true], json: ["medium", false, true], yaml: ["small", false, true], xml: ["large", false, true], md: ["small", false, true], html: ["small", true, true],
};

const media = new Set(["image", "video", "audio"]);

/** Rows for two formats. Only what makes sense for both of them. */
export function compare(from: Format, to: Format) {
  const [a, b] = [traits[from]!, traits[to]!];
  const kinds = [info(from).kind, info(to).kind];
  return [
    { key: "size" as const, values: [a[0], b[0]] },
    { key: "opens" as const, values: [a[1] ? "most" : "some", b[1] ? "most" : "some"] as ("most" | "some")[] },
    ...(kinds.every((k) => media.has(k)) ? [{ key: "lossless" as const, values: [a[2], b[2]] }] : []),
    ...(kinds.every((k) => k === "image") ? [{ key: "clear" as const, values: [a[3], b[3]] }] : []),
    ...(kinds.every((k) => !media.has(k)) ? [{ key: "editable" as const, values: [a[2], b[2]] }] : []),
  ].map(({ key, values }) => ({ key, values: values.map((v) => (typeof v === "string" ? v : v ? "yes" : "no")) as ("yes" | "no" | "most" | "some" | Size)[] }));
}
