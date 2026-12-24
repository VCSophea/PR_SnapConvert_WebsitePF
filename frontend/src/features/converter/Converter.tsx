"use client";

import {
  ArrowDown, ArrowRight, ArrowUp, CircleAlert, CircleCheck, CloudUpload, Download, FileArchive, LoaderCircle, Plus, RotateCcw, Settings2, ShieldCheck, Trash2, X, Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { KindIcon } from "@/components/KindIcon";
import { acceptList, formatName, info, isOperation, kinds, limitFor, needsServer, readable, targetsOf, type Format, type Target } from "@/config/formats";
import type { Dictionary } from "@/i18n";
import { fill } from "@/i18n/fill";
import { fieldsFor, OptionFields } from "./OptionFields";
import { addFiles, cancel, change, changeAll, clearAll, joins, move, removeItem, save, saveAll, setPreset, start, useOptionsForAll, useQueue, type Item } from "./queue";
import { Scene, type Flow } from "./Scene";

export type ConverterTexts = Pick<Dictionary, "drop" | "queue" | "targets" | "options" | "errors" | "kinds">;

interface Props {
  lang: string;
  t: ConverterTexts;
  /** What the page is about. */
  from?: Format[];
  to?: Target;
  flow?: Flow;
  maxKb?: number;
  /** Opens the options of the first file, for pages such as "Resize image". */
  showOptions?: boolean;
}

const previewable = new Set<Format>(["jpg", "jfif", "png", "webp", "avif", "gif", "svg", "bmp"]);
const targetName = (target: Target, t: ConverterTexts) => (isOperation(target) ? t.targets[target] : formatName(target));

export function Converter({ lang, t, from, to, flow, maxKb, showOptions = false }: Props) {
  const { items, skipped, running } = useQueue();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLElement>(null);
  const [over, setOver] = useState(false);

  const size = useMemo(() => {
    const format = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
    return (bytes: number) => {
      const units = ["B", "KB", "MB", "GB"];
      const power = Math.min(3, Math.floor(Math.log2(Math.max(1, bytes)) / 10));
      return `${format.format(bytes / 1024 ** power)} ${units[power]}`;
    };
  }, [lang]);

  const fromKey = from?.join();
  useEffect(() => setPreset({ from, to, maxKb }), [fromKey, to, maxKb]); // eslint-disable-line react-hooks/exhaustive-deps

  // Files can be dropped and pasted anywhere on the page.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const enter = (e: DragEvent) => hasFiles(e) && (depth++, setOver(true));
    const leave = (e: DragEvent) => hasFiles(e) && --depth <= 0 && ((depth = 0), setOver(false));
    const hover = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      add([...(e.dataTransfer?.files ?? [])]);
    };
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.length) add(files);
    };
    document.addEventListener("dragenter", enter);
    document.addEventListener("dragleave", leave);
    document.addEventListener("dragover", hover);
    document.addEventListener("drop", drop);
    document.addEventListener("paste", paste);
    return () => {
      document.removeEventListener("dragenter", enter);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("dragover", hover);
      document.removeEventListener("drop", drop);
      document.removeEventListener("paste", paste);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  function add(files: File[]) {
    if (!files.length) return;
    addFiles(files);
    requestAnimationFrame(() => list.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  const todo = items.filter((item) => item.status === "idle" || item.status === "error").length;
  const outputs = items.flatMap((item) => item.outputs);
  const shared = items.length ? targetsOf(items[0].format).filter((target) => items.every((item) => targetsOf(item.format).includes(target))) : [];
  // Up to 20 results are easier to find under a heading.
  const groups = [
    ...kinds.map((kind) => ({ name: t.kinds[kind], list: shared.filter((target) => !isOperation(target) && info(target).kind === kind) })),
    { name: t.queue.edit, list: shared.filter(isOperation) as Target[] },
  ].filter(({ list }) => list.length);
  const kind = items.length && items.every((item) => info(item.format).kind === info(items[0].format).kind) ? info(items[0].format).kind : undefined;
  const servers = items.length ? items.some((item) => needsServer(item.format, item.target)) : Boolean(from && to && needsServer(from[0], to));
  // iPhones hide files whose type they don't know, so the picker only narrows down when the page is about one format.
  const accept = from ? acceptList(from) : acceptList(readable());

  const picker = (
    <input ref={input} type="file" multiple accept={accept} className="sr-only" tabIndex={-1} aria-hidden
      onChange={(e) => {
        add([...(e.target.files ?? [])]);
        e.target.value = ""; // choosing the same file again must work
      }} />
  );
  const promise = (
    <p className="flex items-center justify-center gap-2 text-sm text-muted">
      {servers ? <CloudUpload className="size-4 shrink-0 text-accent" aria-hidden /> : <ShieldCheck className="size-4 shrink-0 text-accent" aria-hidden />}
      {servers ? t.drop.server : t.drop.local}
    </p>
  );

  if (!items.length) {
    return (
      <div className={`glass mt-7 p-2.5 transition-transform sm:p-3 ${over ? "scale-[1.02]" : ""}`}>
        {picker}
        {/* The whole box can be clicked; the button inside is what keyboards and screen readers use. */}
        <div onClick={() => input.current?.click()} className={`cursor-pointer rounded-2xl border-2 border-dashed px-4 pt-5 pb-6 transition-colors sm:pt-7 sm:pb-8 ${over ? "border-brand bg-soft" : "border-line hover:border-brand/60"}`}>
          <Scene flow={flow} busy={over} />
          <p className="mt-5 text-xl font-bold sm:text-2xl">{over ? t.drop.release : t.drop.title}</p>
          <p className="mt-1.5 text-sm text-muted sm:text-base">{t.drop.text}</p>
          <button type="button" onClick={(e) => (e.stopPropagation(), input.current?.click())} className="btn btn-primary btn-glow mt-5 min-h-13 px-8 text-base">
            <Plus className="size-5" aria-hidden /> {t.drop.choose}
          </button>
          {from && to && <p className="mt-3 text-xs text-muted">{fill(t.drop.limit, { size: size(limitFor(from[0], to)) })}</p>}
        </div>
        <div className="px-2 pt-3 pb-1">{promise}</div>
        <Skipped names={skipped} text={t.queue.skipped} />
      </div>
    );
  }

  return (
    <section ref={list} data-kind={kind} aria-label={t.queue.title} className={`glass mt-7 scroll-mt-4 p-3 text-start transition-transform sm:p-5 ${over ? "scale-[1.01] ring-2 ring-brand" : ""}`}>
      {picker}
      <div className="flex items-center justify-between gap-2">
        <h2 className="ps-1 text-lg font-bold">{t.queue.title} <span className="text-muted">({items.length})</span></h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={running} className="btn btn-outline disabled:opacity-50"><Plus className="size-4" aria-hidden /> {t.drop.add}</button>
          <button type="button" onClick={clearAll} aria-label={t.queue.clear} title={t.queue.clear} className="btn btn-outline size-11 px-0"><Trash2 className="size-4" aria-hidden /></button>
        </div>
      </div>

      {shared.length > 0 && (
        <fieldset disabled={running} className="mt-4 disabled:opacity-60">
          <legend className="mb-2 ps-1 text-sm font-semibold text-muted">{items.length > 1 ? t.queue.allTo : t.queue.to}</legend>
          <div className="grid gap-2.5">
            {groups.map(({ name, list }) => (
              <div key={name} role="group" aria-label={name} className="sm:flex sm:items-start sm:gap-3">
                {groups.length > 1 && <p aria-hidden className="mb-1 ps-1 text-xs font-semibold text-muted sm:mb-0 sm:w-24 sm:shrink-0 sm:pt-3.5">{name}</p>}
                <div className="flex flex-wrap gap-1.5">
                  {list.map((target) => {
                    const on = items.every((item) => item.target === target);
                    return (
                      <button key={target} type="button" aria-pressed={on} onClick={() => changeAll(target)}
                        className={`btn min-w-14 border px-3 ${on ? "btn-primary btn-glow border-transparent" : "border-line bg-page hover:border-brand"}`}>
                        {targetName(target, t)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      )}

      <ul className="mt-4 grid gap-2.5">
        {items.map((item, i) => (
          <Row key={item.id} item={item} t={t} size={size} running={running} count={items.length} index={i} open={showOptions && i === 0} />
        ))}
      </ul>
      <Skipped names={skipped} text={t.queue.skipped} />

      <div className="mt-4 grid gap-2 sm:flex sm:justify-end">
        {running ? (
          <button type="button" onClick={cancel} className="btn btn-outline min-h-13 px-8 text-base"><X className="size-5" aria-hidden /> {t.queue.cancel}</button>
        ) : (
          <>
            {outputs.length > 1 && (
              <button type="button" onClick={() => void saveAll(outputs)} className={`btn min-h-13 px-6 text-base ${todo ? "btn-outline" : "btn-primary btn-glow"}`}>
                <FileArchive className="size-5" aria-hidden /> {t.queue.downloadAll}
              </button>
            )}
            {todo > 0 && (
              <button type="button" onClick={() => void start()} className="btn btn-primary btn-glow min-h-13 px-10 text-base">
                <Zap className="size-5" aria-hidden /> {todo > 1 ? fill(t.queue.convertAll, { count: String(todo) }) : t.queue.convert}
              </button>
            )}
          </>
        )}
      </div>
      <p role="status" className="sr-only">{running ? t.queue.converting : outputs.length && !todo ? t.queue.ready : ""}</p>
      <div className="pt-4">{promise}</div>
    </section>
  );
}

function Skipped({ names, text }: { names: string[]; text: string }) {
  if (!names.length) return null;
  return (
    <p role="alert" className="mt-3 flex items-start justify-center gap-2 px-2 text-sm font-medium text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0 break-words">{fill(text, { names: names.slice(0, 5).join(", ") + (names.length > 5 ? " …" : "") })}</span>
    </p>
  );
}

function Preview({ item }: { item: Item }) {
  const [url, setUrl] = useState("");
  const show = previewable.has(item.format) && item.file.size < 30_000_000;
  useEffect(() => {
    if (!show) return;
    const next = URL.createObjectURL(item.file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [item.file, show]);
  const { kind } = info(item.format);
  return (
    <span className={`k-${kind} k-solid grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" className="size-full bg-page object-cover" onError={() => setUrl("")} /> : <KindIcon kind={kind} className="size-5" />}
    </span>
  );
}

interface RowProps {
  item: Item;
  t: ConverterTexts;
  size: (bytes: number) => string;
  running: boolean;
  count: number;
  index: number;
  open: boolean;
}

function Row({ item, t, size, running, count, index, open: openFirst }: RowProps) {
  const [open, setOpen] = useState(openFirst);
  const fields = fieldsFor(item.format, item.target);
  const targets = targetsOf(item.format);
  const { status, outputs } = item;
  const total = outputs.reduce((sum, output) => sum + output.blob.size, 0);
  const saved = item.target === "compress" && outputs.length ? Math.round((1 - total / item.file.size) * 100) : 0;
  const small = "btn size-11 shrink-0 px-0 text-muted hover:bg-hover disabled:opacity-40";
  // Order matters when several files become one.
  const ordered = count > 1 && joins(item) && status !== "working";

  return (
    <li className="result-in rounded-2xl border border-line bg-page p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <Preview item={item} />
        <div className="min-w-0 flex-1 basis-40">
          <p className="truncate font-semibold" title={item.file.name} dir="auto">{item.file.name}</p>
          <p className="text-sm text-muted">
            <span dir="ltr">{size(item.file.size)}</span>
            {outputs.length > 0 && (
              <>
                <ArrowRight className="mx-1 inline size-3.5 rtl:rotate-180" aria-hidden /><span dir="ltr" className="font-semibold text-ink">{size(total)}</span>
                {item.target === "compress" && <span className="ms-1.5 font-semibold text-emerald-700 dark:text-emerald-400">{saved > 0 ? fill(t.queue.smaller, { percent: String(saved) }) : t.queue.same}</span>}
                {outputs.length > 1 && <span className="ms-1.5">{fill(t.queue.files, { count: String(outputs.length) })}</span>}
              </>
            )}
          </p>
        </div>

        <div className={`flex items-center gap-1 ${count > 1 || fields.length ? "max-sm:w-full" : ""}`}>
          {ordered && (
            <>
              <button type="button" disabled={running || index === 0} onClick={() => move(item.id, -1)} aria-label={`${t.queue.up}: ${item.file.name}`} className={small}><ArrowUp className="size-4" aria-hidden /></button>
              <button type="button" disabled={running || index === count - 1} onClick={() => move(item.id, 1)} aria-label={`${t.queue.down}: ${item.file.name}`} className={small}><ArrowDown className="size-4" aria-hidden /></button>
            </>
          )}
          {count > 1 && (
            <select value={item.target} disabled={running} aria-label={`${t.queue.to}: ${item.file.name}`} onChange={(e) => change(item.id, { target: e.target.value as Target })} className="field w-auto max-w-44 flex-1 bg-surface disabled:opacity-60">
              {kinds.map((kind) => {
                const list = targets.filter((target) => !isOperation(target) && info(target).kind === kind);
                return list.length > 0 && <optgroup key={kind} label={t.kinds[kind]}>{list.map((target) => <option key={target} value={target}>{targetName(target, t)}</option>)}</optgroup>;
              })}
              {targets.filter(isOperation).map((target) => <option key={target} value={target}>{targetName(target, t)}</option>)}
            </select>
          )}
          {fields.length > 0 && (
            <button type="button" disabled={running} aria-expanded={open} onClick={() => setOpen(!open)} className={`btn px-3 disabled:opacity-40 ${open ? "bg-soft text-accent" : "text-muted hover:bg-hover"}`}>
              <Settings2 className="size-4" aria-hidden /> {t.queue.options}
            </button>
          )}
          <button type="button" disabled={running && status !== "waiting"} onClick={() => removeItem(item.id)} aria-label={`${t.queue.remove}: ${item.file.name}`} className={`${small} ms-auto`}><X className="size-4" aria-hidden /></button>
        </div>
      </div>

      {open && fields.length > 0 && !running && (
        <div className="mt-3 border-t border-line pt-4">
          <OptionFields fields={fields} target={item.target} options={item.target === "rotate" && !item.options.rotate ? { ...item.options, rotate: 90 } : item.options} onChange={(options) => change(item.id, { options })} t={t.options} />
          {count > 1 && <button type="button" onClick={() => useOptionsForAll(item.id)} className="btn btn-outline mt-4">{t.queue.applyAll}</button>}
        </div>
      )}

      {status === "waiting" && <p className="mt-2.5 text-sm text-muted">{t.queue.waiting}…</p>}
      {status === "working" && (
        <div className="mt-3">
          <div role="progressbar" aria-label={item.file.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.progress * 100)} className="h-2 overflow-hidden rounded-full bg-line">
            <div className="bar h-full rounded-full transition-[width] duration-200" style={{ width: `${Math.max(4, item.progress * 100)}%` }} />
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> {item.loading ? t.queue.engine : t.queue.converting}… {Math.round(item.progress * 100)}%
          </p>
        </div>
      )}
      {status === "error" && item.error && (
        <div role="alert" className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-danger">
          <span className="flex items-start gap-2"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {t.errors[item.error]}</span>
          {!running && <button type="button" onClick={() => void start()} className="btn btn-outline text-ink"><RotateCcw className="size-4" aria-hidden /> {t.queue.retry}</button>}
        </div>
      )}
      {status === "done" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><CircleCheck className="size-4" aria-hidden /> {item.joined ? t.queue.combined : t.queue.done}</p>
          {outputs.length > 0 && (
            <button type="button" onClick={() => (outputs.length > 1 ? void saveAll(outputs) : save(outputs[0]))} className="btn btn-primary max-sm:w-full">
              <Download className="size-4" aria-hidden /> {t.queue.download}{outputs.length > 1 ? " (ZIP)" : ` ${outputs[0].name.split(".").pop()?.toUpperCase()}`}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
