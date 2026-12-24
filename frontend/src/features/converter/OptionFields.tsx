import type { ReactNode } from "react";
import { info, isOperation, needsServer, type Format, type Target } from "@/config/formats";
import type { Options } from "@/converters";
import type { Dictionary } from "@/i18n";

type Field = keyof Options | "size";

/** Only what changes the result of this conversion. */
export function fieldsFor(format: Format, target: Target): Field[] {
  const { kind } = info(format);
  if (needsServer(format, target)) return [];
  if (kind === "image" && target !== "mp4" && target !== "webm") {
    const picture: Field[] = ["size", "rotate", "grayscale"];
    if (target === "pdf") return ["combine", "pageSize", "quality", ...picture];
    if (target === "ico") return ["rotate", "grayscale"];
    if (target === "rotate") return ["rotate"];
    const lossy = ["jpg", "webp", "avif", "compress"].includes(target);
    const seeThrough = !["jpg", "jfif", "bmp"].includes(format);
    return [...(target === "compress" ? (["maxKb"] as const) : []), ...(lossy ? (["quality"] as const) : []), ...picture, ...(seeThrough && (target === "jpg" || target === "bmp") ? (["background"] as const) : [])];
  }
  if (kind === "video" || kind === "audio" || kind === "image") {
    if (target === "trim") return ["start", "end"];
    if (target === "mute") return [];
    if (target === "rotate") return ["rotate"];
    if (target === "compress" && kind === "audio") return ["level"];
    if (target === "gif") return ["height", "fps", "start", "end"];
    if (!isOperation(target) && info(target).kind === "audio") return [...(["wav", "aiff", "flac"].includes(target) ? [] : (["bitrate"] as const)), "start", "end"];
    return ["level", "height", "mute", "start", "end"];
  }
  if (kind === "pdf") {
    switch (target) {
      case "merge": return [];
      case "split": return ["pages", "separate"];
      case "rotate": return ["rotate", "pages"];
      case "compress": return ["level"];
      case "txt": return ["pages"];
      default: return ["dpi", ...(target === "png" ? [] : (["quality"] as const)), "pages"];
    }
  }
  return [];
}

interface Props {
  fields: Field[];
  target: Target;
  options: Options;
  onChange: (options: Partial<Options>) => void;
  t: Dictionary["options"];
}

export function OptionFields({ fields, target, options: o, onChange, t }: Props) {
  const label = (text: string, input: ReactNode, wide = false) => (
    <label className={`grid content-start gap-1.5 text-sm font-semibold ${wide ? "sm:col-span-2" : ""}`}>
      {text}
      {input}
    </label>
  );
  const select = <K extends keyof Options>(key: K, text: string, choices: [Options[K] & (string | number), string][]) =>
    label(text, (
      <select value={o[key] as string | number} onChange={(e) => onChange({ [key]: choices.find(([value]) => String(value) === e.target.value)![0] })} className="field">
        {choices.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select>
    ));
  const check = (key: "grayscale" | "combine" | "mute" | "separate", text: string) => (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end text-sm font-semibold">
      <input type="checkbox" checked={o[key]} onChange={(e) => onChange({ [key]: e.target.checked })} className="size-5 accent-[var(--brand)]" /> {text}
    </label>
  );
  const number = (key: "maxKb" | "maxWidth" | "maxHeight" | "start" | "end", text: string, max: number, step = 1, hint = "") => (
    <input type="number" inputMode="decimal" min={0} max={max} step={step} value={o[key] || ""} placeholder={hint} aria-label={text}
      onChange={(e) => onChange({ [key]: Math.min(max, Math.max(0, Number(e.target.value) || 0)) })} className="field" />
  );
  const turn: [Options["rotate"], string][] = [[90, "90°"], [180, "180°"], [270, "270°"]];

  const render: Partial<Record<Field, () => ReactNode>> = {
    quality: () => label(`${t.quality}: ${o.quality}%`, <input type="range" min={10} max={100} step={5} value={o.quality} onChange={(e) => onChange({ quality: Number(e.target.value) })} className="h-11 w-full accent-[var(--brand)]" />),
    maxKb: () => label(t.maxKb, number("maxKb", t.maxKb, 100_000, 1, t.keepAny)),
    size: () => (
      <fieldset className="grid content-start gap-1.5 text-sm font-semibold">
        <legend className="mb-1.5">{t.size} (px)</legend>
        <div className="grid grid-cols-2 gap-2">
          {number("maxWidth", t.width, 16_000, 1, t.width)}
          {number("maxHeight", t.height, 16_000, 1, t.height)}
        </div>
      </fieldset>
    ),
    // Turning PDF pages by nothing would do nothing.
    rotate: () => target === "rotate" ? select("rotate", t.rotate, turn) : select("rotate", t.rotate, [[0, t.none], ...turn]),
    grayscale: () => check("grayscale", t.grayscale),
    background: () => label(t.background, <input type="color" value={o.background} onChange={(e) => onChange({ background: e.target.value })} className="field cursor-pointer p-1" />),
    combine: () => check("combine", t.combine),
    pageSize: () => select("pageSize", t.page, [["fit", t.fit], ["a4", "A4"]]),
    height: () => select("height", t.resolution, [[0, target === "gif" ? "360p" : t.keep], ...(target === "gif" ? [720, 480, 240] : [2160, 1440, 1080, 720, 480, 360]).map((h) => [h, `${h}p`] as [number, string])]),
    level: () => select("level", t.level, [["high", t.high], ["medium", t.medium], ["small", t.small]]),
    mute: () => check("mute", t.mute),
    fps: () => select("fps", t.fps, [8, 12, 15, 24].map((n) => [n, String(n)] as [number, string])),
    bitrate: () => select("bitrate", t.bitrate, [320, 256, 192, 128, 64].map((n) => [n, `${n} kbps`] as [number, string])),
    start: () => label(t.start, number("start", t.start, 86_400, 0.1, "0")),
    end: () => label(t.end, number("end", t.end, 86_400, 0.1, "–")),
    pages: () => label(t.pages, <input value={o.pages} onChange={(e) => onChange({ pages: e.target.value })} placeholder={t.pagesHint} dir="ltr" inputMode="text" maxLength={200} className="field" />),
    separate: () => check("separate", t.separate),
    dpi: () => select("dpi", t.dpi, [96, 150, 200, 300].map((n) => [n, `${n} DPI`] as [number, string])),
  };

  return (
    <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map((field) => <div key={field} className="grid">{render[field]?.()}</div>)}
    </div>
  );
}
