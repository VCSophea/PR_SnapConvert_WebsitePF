/** What the site converts, and every page about it. The API has the same list in backend/src/core/formats.py. */

export type Kind = "image" | "video" | "audio" | "pdf" | "document" | "data";

interface FormatInfo {
  kind: Kind;
  /** Name shown to people, when it isn't the extension in capitals. */
  name?: string;
  /** Other extensions for the same format. */
  also?: string[];
  /** Can be opened but not created. */
  readOnly?: boolean;
  /** Can be created but not opened. */
  writeOnly?: boolean;
}

export const formats = {
  jpg: { kind: "image", also: ["jpeg"] },
  jfif: { kind: "image", readOnly: true },
  png: { kind: "image" },
  webp: { kind: "image", name: "WebP" },
  avif: { kind: "image" },
  heic: { kind: "image", also: ["heif"], readOnly: true },
  gif: { kind: "image" },
  svg: { kind: "image", readOnly: true },
  bmp: { kind: "image" },
  tiff: { kind: "image", also: ["tif"] },
  ico: { kind: "image" },
  mp4: { kind: "video", also: ["m4v"] },
  mov: { kind: "video", also: ["qt"] },
  webm: { kind: "video", name: "WebM" },
  mkv: { kind: "video" },
  avi: { kind: "video" },
  wmv: { kind: "video", readOnly: true },
  flv: { kind: "video", readOnly: true },
  "3gp": { kind: "video", readOnly: true },
  mpg: { kind: "video", also: ["mpeg"], readOnly: true },
  ts: { kind: "video", also: ["mts", "m2ts"], readOnly: true },
  mp3: { kind: "audio" },
  wav: { kind: "audio" },
  m4a: { kind: "audio" },
  aac: { kind: "audio" },
  ogg: { kind: "audio", also: ["oga"] },
  opus: { kind: "audio" },
  flac: { kind: "audio" },
  aiff: { kind: "audio", also: ["aif"] },
  wma: { kind: "audio", readOnly: true },
  amr: { kind: "audio", readOnly: true },
  m4r: { kind: "audio", writeOnly: true },
  pdf: { kind: "pdf" },
  docx: { kind: "document", name: "Word" },
  doc: { kind: "document", readOnly: true },
  odt: { kind: "document" },
  rtf: { kind: "document" },
  txt: { kind: "document" },
  xlsx: { kind: "document", name: "Excel" },
  xls: { kind: "document", readOnly: true },
  ods: { kind: "document" },
  pptx: { kind: "document", name: "PowerPoint" },
  ppt: { kind: "document", readOnly: true },
  odp: { kind: "document" },
  csv: { kind: "data" },
  tsv: { kind: "data" },
  json: { kind: "data" },
  yaml: { kind: "data", also: ["yml"] },
  xml: { kind: "data" },
  md: { kind: "data", name: "Markdown", also: ["markdown"], readOnly: true },
  html: { kind: "data", writeOnly: true },
} as const satisfies Record<string, FormatInfo>;

export type Format = keyof typeof formats;
export const allFormats = Object.keys(formats) as Format[];
export const info = (format: Format): FormatInfo => formats[format];
export const formatName = (format: Format) => info(format).name ?? format.toUpperCase();

/** Work on a file that keeps its format. */
export const operations = ["compress", "trim", "mute", "rotate", "merge", "split"] as const;
export type Operation = (typeof operations)[number];
export type Target = Format | Operation;
export const isOperation = (target: Target): target is Operation => (operations as readonly string[]).includes(target);

/** Pictures that can become smaller without changing their format. */
const shrinkable: Format[] = ["jpg", "png", "webp", "avif"];
const writable = (kind: Kind) => allFormats.filter((f) => info(f).kind === kind && !info(f).readOnly && f !== "m4r");
const WRITER: Format[] = ["pdf", "docx", "odt", "rtf", "txt"];
const SHEETS: Format[] = ["pdf", "xlsx", "ods", "csv"];
const SLIDES: Format[] = ["pdf", "pptx", "odp"];
const DATA: Format[] = ["json", "csv", "tsv", "yaml", "xml"];
const documentTargets: Partial<Record<Format, Format[]>> = {
  docx: WRITER, doc: WRITER, odt: WRITER, rtf: WRITER, txt: WRITER,
  xlsx: SHEETS, xls: SHEETS, ods: SHEETS,
  pptx: SLIDES, ppt: SLIDES, odp: SLIDES,
};

/** Everything a format can become, the most useful first. */
export function targetsOf(source: Format): Target[] {
  const others = (list: Format[]) => list.filter((f) => f !== source);
  switch (info(source).kind) {
    case "image": {
      const same: Target[] = shrinkable.includes(source) ? ["compress", "rotate"] : [];
      return [...others(writable("image")), "pdf", ...same, ...(source === "gif" ? (["mp4", "webm"] as const) : [])];
    }
    case "video":
      return [...others(writable("video")), "gif", ...writable("audio"), "m4r", ...(info(source).readOnly ? [] : (["compress", "trim", "mute", "rotate"] as const))];
    case "audio":
      return [...others(writable("audio")), "m4r", ...(["mp3", "m4a", "aac", "ogg", "opus"].includes(source) ? (["compress"] as const) : []), ...(info(source).readOnly ? [] : (["trim"] as const))];
    case "pdf":
      return ["jpg", "png", "webp", "docx", "txt", "merge", "split", "compress", "rotate"];
    case "document":
      return others(documentTargets[source] ?? []);
    case "data":
      if (source === "md") return ["html"];
      return source === "csv" ? [...others(DATA), "xlsx", "pdf", "ods"] : others(DATA);
  }
}

const OFFICE = new Set<string>([...WRITER, ...SHEETS, ...SLIDES].filter((f) => !["pdf", "csv", "txt"].includes(f)));
/** Office files need a full office program, so these conversions happen on our server. All others stay on the device. */
export const needsServer = (source: Format, target: Target) =>
  info(source).kind === "document" || OFFICE.has(target) || (source === "csv" && target === "pdf");

const byExtension = new Map<string, Format>(allFormats.filter((f) => !info(f).writeOnly).flatMap((f) => [f, ...(info(f).also ?? [])].map((e) => [e, f] as const)));
const byMime: Record<string, Format> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/heic": "heic", "image/heif": "heic",
  "image/gif": "gif", "image/svg+xml": "svg", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "audio/mpeg": "mp3",
  "audio/wav": "wav", "audio/mp4": "m4a", "application/pdf": "pdf", "application/json": "json", "text/csv": "csv", "text/plain": "txt",
};

export const formatOf = (file: { name: string; type: string }): Format | undefined =>
  byExtension.get(file.name.split(".").pop()?.toLowerCase() ?? "") ?? byMime[file.type.split(";")[0]];

export const readable = (kind?: Kind) => allFormats.filter((f) => !info(f).writeOnly && (!kind || info(f).kind === kind));

/** For the file picker. */
export const acceptList = (list: readonly Format[]) => list.flatMap((f) => [f, ...(info(f).also ?? [])]).map((e) => `.${e}`).join(",");

export const documentLimitMb = 25; // the API's MAX_UPLOAD_MB
const MB = 1024 * 1024;
export const limitFor = (source: Format, target: Target) =>
  needsServer(source, target) ? documentLimitMb * MB : { image: 100, video: 1000, audio: 500, pdf: 200, document: documentLimitMb, data: 50 }[info(source).kind] * MB;

// ─── Pages ───────────────────────────────────────────────────────────────────────────

export type ToolId =
  | "compress-image" | "compress-jpg" | "compress-png" | "compress-to-kb" | "resize-image" | "rotate-image"
  | "compress-video" | "trim-video" | "mute-video" | "rotate-video" | "trim-audio" | "compress-audio"
  | "merge-pdf" | "split-pdf" | "compress-pdf" | "rotate-pdf";
export type HubId = Kind;

export type Page =
  | { type: "hub"; slug: string; kind: Kind; id: HubId }
  | { type: "tool"; slug: string; kind: Kind; id: ToolId; from: Format[]; to: Target; maxKb?: number }
  | { type: "pair"; slug: string; kind: Kind; from: Format; to: Format; popular?: boolean };

const hub = (kind: Kind, slug: string): Page => ({ type: "hub", kind, slug, id: kind });
const tool = (kind: Kind, id: ToolId, from: Format[], to: Target, more: { slug?: string; maxKb?: number } = {}): Page => ({ type: "tool", kind, slug: id, id, from, to, ...more });
const words: Partial<Record<Format, string>> = { docx: "word", xlsx: "excel", pptx: "powerpoint" };
// People search for "doc to docx", not for "doc to word".
const upgrades: Format[] = ["doc", "xls", "ppt"];
const pairs = (kind: Kind, list: [Format, Format, boolean?][]): Page[] =>
  list.map(([from, to, popular]) => ({ type: "pair", kind, from, to, popular, slug: `${words[from] ?? from}-to-${upgrades.includes(from) ? to : (words[to] ?? to)}` }));
export const pairNames = ({ from, to }: { from: Format; to: Format }) => ({ from: formatName(from), to: upgrades.includes(from) ? to.toUpperCase() : formatName(to) });

const films: Format[] = ["mp4", "mov", "webm", "mkv", "avi"];

/** The most useful ones first: lists show only the beginning. */
export const pages: Page[] = [
  hub("image", "image-converter"),
  hub("video", "video-converter"),
  hub("audio", "audio-converter"),
  hub("pdf", "pdf-tools"),
  hub("document", "document-converter"),
  hub("data", "data-converter"),
  tool("image", "compress-image", shrinkable, "compress"),
  tool("image", "resize-image", shrinkable, "compress"),
  tool("image", "compress-to-kb", shrinkable, "compress", { slug: "compress-image-to-100kb", maxKb: 100 }),
  tool("image", "compress-jpg", ["jpg"], "compress"),
  tool("image", "compress-png", ["png"], "compress"),
  tool("image", "rotate-image", shrinkable, "rotate"),
  tool("video", "compress-video", films, "compress"),
  tool("video", "trim-video", films, "trim"),
  tool("video", "mute-video", films, "mute"),
  tool("video", "rotate-video", films, "rotate"),
  tool("audio", "trim-audio", ["mp3", "m4a", "wav", "ogg", "flac", "aac", "opus", "aiff"], "trim"),
  tool("audio", "compress-audio", ["mp3", "m4a", "ogg", "aac", "opus"], "compress"),
  tool("pdf", "merge-pdf", ["pdf"], "merge"),
  tool("pdf", "split-pdf", ["pdf"], "split"),
  tool("pdf", "compress-pdf", ["pdf"], "compress"),
  tool("pdf", "rotate-pdf", ["pdf"], "rotate"),
  ...pairs("image", [
    ["heic", "jpg", true], ["webp", "jpg", true], ["png", "jpg", true], ["jpg", "png"], ["webp", "png"], ["jpg", "webp"], ["png", "webp"],
    ["avif", "jpg"], ["jfif", "jpg"], ["svg", "png"], ["png", "ico"], ["heic", "png"], ["avif", "png"], ["tiff", "jpg"], ["gif", "mp4"],
    ["svg", "jpg"], ["bmp", "jpg"], ["gif", "jpg"], ["gif", "png"], ["tiff", "png"], ["ico", "png"], ["jpg", "avif"], ["png", "avif"],
  ]),
  ...pairs("video", [
    ["mov", "mp4", true], ["mkv", "mp4"], ["webm", "mp4"], ["mp4", "gif", true], ["avi", "mp4"], ["wmv", "mp4"], ["mp4", "webm"], ["mov", "gif"],
    ["flv", "mp4"], ["3gp", "mp4"], ["ts", "mp4"], ["mpg", "mp4"], ["mp4", "mov"], ["mp4", "avi"], ["mp4", "mkv"], ["webm", "gif"],
  ]),
  ...pairs("audio", [
    ["mp4", "mp3", true], ["m4a", "mp3", true], ["wav", "mp3"], ["mov", "mp3"], ["ogg", "mp3"], ["flac", "mp3"], ["mp3", "wav"], ["mp3", "m4r"],
    ["aac", "mp3"], ["opus", "mp3"], ["wma", "mp3"], ["webm", "mp3"], ["mkv", "mp3"], ["amr", "mp3"], ["aiff", "mp3"], ["mp4", "wav"],
    ["m4a", "wav"], ["ogg", "wav"], ["flac", "wav"], ["mp3", "m4a"], ["mp3", "ogg"], ["wav", "flac"], ["wav", "m4a"],
  ]),
  ...pairs("pdf", [
    ["jpg", "pdf", true], ["pdf", "jpg", true], ["pdf", "docx", true], ["png", "pdf"], ["pdf", "png"], ["heic", "pdf"], ["pdf", "txt"],
    ["webp", "pdf"], ["tiff", "pdf"], ["svg", "pdf"], ["pdf", "webp"],
  ]),
  ...pairs("document", [
    ["docx", "pdf", true], ["xlsx", "pdf"], ["pptx", "pdf"], ["txt", "pdf"], ["xlsx", "csv"], ["csv", "xlsx"], ["doc", "docx"], ["odt", "docx"],
    ["rtf", "pdf"], ["odt", "pdf"], ["xls", "xlsx"], ["ppt", "pptx"], ["docx", "txt"], ["docx", "odt"], ["txt", "docx"], ["ods", "xlsx"], ["odp", "pptx"], ["csv", "pdf"],
  ]),
  ...pairs("data", [
    ["csv", "json", true], ["json", "csv"], ["json", "xml"], ["xml", "json"], ["yaml", "json"], ["json", "yaml"], ["xml", "csv"], ["csv", "xml"],
    ["tsv", "csv"], ["md", "html"],
  ]),
];

export const kinds: Kind[] = ["image", "video", "audio", "pdf", "document", "data"];
export const pageBySlug = new Map(pages.map((page) => [page.slug, page]));
export const hubOf = (kind: Kind) => pages.find((page) => page.type === "hub" && page.kind === kind)!;

/** Other addresses people type or link to. They forward to the page on the left. */
export const aliases: Record<string, string[]> = {
  "image-converter": ["jpg-converter", "png-converter", "heic-converter", "webp-converter", "photo-converter", "picture-converter", "convert-image"],
  "video-converter": ["mp4-converter", "mov-converter", "convert-video", "movie-converter"],
  "audio-converter": ["sound-converter", "music-converter", "mp3-converter", "convert-audio"],
  "pdf-tools": ["pdf-converter", "pdf"],
  "document-converter": ["file-converter", "office-converter", "doc-converter"],
  "compress-image": ["image-compressor", "photo-compressor", "reduce-image-size"],
  "compress-image-to-100kb": ["compress-image-to-20kb", "compress-image-to-50kb", "compress-image-to-200kb", "compress-image-to-kb", "resize-image-in-kb", "reduce-image-size-in-kb"],
  "compress-jpg": ["compress-jpeg", "jpg-compressor", "jpeg-compressor"],
  "compress-png": ["png-compressor"],
  "rotate-image": ["rotate-photo", "image-rotator"],
  "trim-video": ["video-trimmer", "cut-video", "video-cutter", "mp4-cutter"],
  "mute-video": ["remove-audio-from-video", "remove-sound-from-video"],
  "rotate-video": ["video-rotator", "rotate-mp4"],
  "trim-audio": ["mp3-cutter", "audio-cutter", "audio-trimmer", "cut-mp3", "trim-mp3"],
  "compress-audio": ["compress-mp3", "mp3-compressor", "audio-compressor"],
  "resize-image": ["image-resizer", "photo-resizer"],
  "compress-video": ["video-compressor", "compress-mp4"],
  "merge-pdf": ["pdf-merger", "combine-pdf", "join-pdf"],
  "split-pdf": ["pdf-splitter", "extract-pdf-pages"],
  "compress-pdf": ["pdf-compressor", "reduce-pdf-size"],
  "heic-to-jpg": ["heic-to-jpeg", "iphone-photo-to-jpg", "heif-to-jpg"],
  "webp-to-jpg": ["webp-to-jpeg"],
  "png-to-jpg": ["png-to-jpeg"],
  "jpg-to-png": ["jpeg-to-png"],
  "jpg-to-pdf": ["jpeg-to-pdf", "image-to-pdf", "photo-to-pdf", "picture-to-pdf"],
  "pdf-to-jpg": ["pdf-to-jpeg", "pdf-to-image", "pdf-to-photo"],
  "pdf-to-word": ["pdf-to-docx", "pdf-to-doc"],
  "word-to-pdf": ["docx-to-pdf", "doc-to-pdf"],
  "excel-to-pdf": ["xlsx-to-pdf", "xls-to-pdf"],
  "powerpoint-to-pdf": ["pptx-to-pdf", "ppt-to-pdf"],
  "excel-to-csv": ["xlsx-to-csv"],
  "csv-to-excel": ["csv-to-xlsx"],
  "txt-to-pdf": ["text-to-pdf"],
  "mp4-to-mp3": ["video-to-mp3", "video-to-audio", "extract-audio"],
  "mp4-to-gif": ["video-to-gif", "gif-maker"],
  "mp3-to-m4r": ["ringtone-maker", "iphone-ringtone"],
  "png-to-ico": ["favicon-generator", "ico-converter"],
  "md-to-html": ["markdown-to-html"],
  "yaml-to-json": ["yml-to-json"],
  "json-to-yaml": ["json-to-yml"],
  "jfif-to-jpg": ["jfif-to-jpeg"],
  "avif-to-jpg": ["avif-to-jpeg"],
  "svg-to-jpg": ["svg-to-jpeg"],
  "jpg-to-avif": ["jpeg-to-avif"],
  "tiff-to-jpg": ["tif-to-jpg", "tiff-to-jpeg"],
  "tiff-to-pdf": ["tif-to-pdf"],
  "tiff-to-png": ["tif-to-png"],
  "mpg-to-mp4": ["mpeg-to-mp4"],
  "ts-to-mp4": ["mts-to-mp4", "m2ts-to-mp4"],
  "word-to-txt": ["docx-to-txt", "word-to-text"],
  "pdf-to-txt": ["pdf-to-text"],
  "odt-to-word": ["odt-to-docx"],
  "word-to-odt": ["docx-to-odt"],
  "txt-to-word": ["text-to-word", "txt-to-docx"],
  "ods-to-excel": ["ods-to-xlsx"],
  "odp-to-powerpoint": ["odp-to-pptx"],
};
