import { useSyncExternalStore } from "react";
import { formatOf, info, isOperation, limitFor, needsServer, targetsOf, type Format, type Target } from "@/config/formats";
import { combine, convert, ConvertError, defaultOptions, type ConvertErrorKey, type Options, type Output } from "@/converters";
import { reportUse } from "@/services/api";

export interface Item {
  id: number;
  file: File;
  format: Format;
  target: Target;
  options: Options;
  status: "idle" | "waiting" | "working" | "done" | "error";
  progress: number;
  /** The converter itself is still being downloaded. */
  loading: boolean;
  outputs: Output[];
  error?: ConvertErrorKey;
  /** Its result is part of the first file's result. */
  joined: boolean;
}

export interface Preset {
  /** What the page is about. New files get this result when their format allows it. */
  from?: Format[];
  to?: Target;
  /** For pages such as "Compress image to 100 KB". */
  maxKb?: number;
}

interface State {
  items: Item[];
  skipped: string[];
  running: boolean;
}

/**
 * The list lives outside React, so files and running conversions survive a change of language or page.
 * Nothing is stored: closing the tab forgets everything.
 */
let state: State = { items: [], skipped: [], running: false };
const empty = state;
const listeners = new Set<() => void>();
let nextId = 0;
let preset: Preset = {};
let abort: AbortController | null = null;

function set(change: Partial<State>) {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}
const patch = (ids: number[], change: Partial<Item>) =>
  set({ items: state.items.map((item) => (ids.includes(item.id) ? { ...item, ...change } : item)) });

export const useQueue = () =>
  useSyncExternalStore(
    (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    () => state,
    () => empty,
  );

const fresh = { status: "idle", progress: 0, loading: false, outputs: [] as Output[], error: undefined, joined: false } as const;
const fits = (format: Format) => (preset.to && targetsOf(format).includes(preset.to) ? preset.to : undefined);

export function setPreset(next: Preset) {
  preset = next;
  if (!state.running && next.to) {
    set({ items: state.items.map((item) => (item.status === "idle" ? { ...item, target: fits(item.format) ?? item.target } : item)) });
  }
}

export function addFiles(files: File[]) {
  const skipped: string[] = [];
  const added: Item[] = [];
  for (const file of files) {
    const format = formatOf(file);
    if (!format || !file.size) {
      skipped.push(file.name);
      continue;
    }
    // Files like the ones already here most likely want the same result.
    const like = [...added, ...state.items].find((item) => item.format === format);
    added.push({ id: ++nextId, file, format, target: like?.target ?? fits(format) ?? targetsOf(format)[0], options: like?.options ?? { ...defaultOptions, maxKb: preset.maxKb ?? 0 }, ...fresh });
  }
  set({ items: [...state.items, ...added], skipped });
}

export const removeItem = (id: number) => set({ items: state.items.filter((item) => item.id !== id) });
export const clearAll = () => (cancel(), set({ items: [], skipped: [] }));

export function change(id: number, edit: { target?: Target; options?: Partial<Options> }) {
  set({ items: state.items.map((item) => (item.id === id ? { ...item, ...fresh, target: edit.target ?? item.target, options: { ...item.options, ...edit.options } } : item)) });
}

/** Gives every file that can have it this result. */
export const changeAll = (target: Target) =>
  set({ items: state.items.map((item) => (targetsOf(item.format).includes(target) ? { ...item, ...fresh, target } : item)) });

export function useOptionsForAll(id: number) {
  const from = state.items.find((item) => item.id === id);
  if (from) set({ items: state.items.map((item) => (item !== from && info(item.format).kind === info(from.format).kind ? { ...item, ...fresh, target: targetsOf(item.format).includes(from.target) ? from.target : item.target, options: from.options } : item)) });
}

export function move(id: number, by: -1 | 1) {
  const items = [...state.items];
  const at = items.findIndex((item) => item.id === id);
  if (at < 0 || !items[at + by]) return;
  [items[at], items[at + by]] = [items[at + by], items[at]];
  // A joined result no longer matches the new order.
  set({ items: items.map((item) => (joins(item) ? { ...item, ...fresh } : item)) });
}

export const joins = (item: Item) => item.target === "merge" || (item.target === "pdf" && info(item.format).kind === "image" && item.options.combine);

export function cancel() {
  abort?.abort(new DOMException("Cancelled", "AbortError"));
}

export async function start() {
  if (state.running) return;
  const todo = state.items.filter((item) => item.status === "idle" || item.status === "error");
  if (!todo.length) return;
  abort = new AbortController();
  const { signal } = abort;

  // Files that end up in one result are one job.
  const jobs: Item[][] = [];
  for (const target of ["merge", "pdf"] as const) {
    if (!todo.some((item) => item.target === target && joins(item))) continue;
    const group = state.items.filter((item) => item.target === target && joins(item));
    if (group.length > 1 || target === "merge") jobs.push(group);
  }
  const grouped = new Set(jobs.flat().map((item) => item.id));
  jobs.push(...todo.filter((item) => !grouped.has(item.id)).map((item) => [item]));
  set({ running: true, skipped: [] });
  patch(jobs.flat().map((item) => item.id), { ...fresh, status: "waiting" });

  for (const job of jobs) {
    if (signal.aborted) break;
    // A file can be removed while it waits.
    const items = job.filter((item) => state.items.some((other) => other.id === item.id));
    if (!items.length) continue;
    const [first] = items;
    const ids = items.map((item) => item.id);
    patch(ids, { status: "working" });
    let shown = 0;
    const task = {
      options: first.options,
      signal,
      progress(value: number, loading = false) {
        const now = Date.now();
        if (now - shown < 100) return;
        shown = now;
        patch(ids, { progress: value, loading });
      },
    };
    const target = isOperation(first.target) ? first.format : first.target;
    const event = { source: first.format, target, count: Math.min(100, items.length), bytes: items.reduce((sum, item) => sum + item.file.size, 0) };
    try {
      if (items.some((item) => item.file.size > limitFor(item.format, item.target))) throw new ConvertError("tooLarge");
      const outputs = grouped.has(first.id) ? await combine(items, task) : await convert(first.file, first.format, first.target, task);
      patch(ids, { status: "done", progress: 1, loading: false, outputs: [], joined: items.length > 1 });
      patch([first.id], { outputs });
      reportUse({ ...event, result: "done" });
    } catch (error) {
      if (signal.aborted) break;
      const key = error instanceof ConvertError ? error.key : error instanceof RangeError ? "memory" : "failed";
      if (!(error instanceof ConvertError)) console.error(error);
      patch(ids, { status: "error", error: key, loading: false });
      // The server already knows about its own errors, and a visitor's typing mistake isn't a fault.
      if (!needsServer(first.format, first.target) && !["pages", "times", "needTwo", "tooLarge"].includes(key)) reportUse({ ...event, result: "failed" });
    }
  }
  set({ running: false, items: state.items.map((item) => (item.status === "waiting" || item.status === "working" ? { ...item, ...fresh } : item)) });
}

export function save({ name, blob }: Output) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function saveAll(outputs: Output[]) {
  if (outputs.length === 1) return save(outputs[0]);
  const { Zip, ZipPassThrough } = await import("fflate");
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const used = new Set<string>();
  await new Promise<void>((resolve, reject) => {
    const zip = new Zip((error, chunk, final) => {
      if (error) return reject(error);
      parts.push(chunk as Uint8Array<ArrayBuffer>);
      if (final) resolve();
    });
    void (async () => {
      for (const { name, blob } of outputs) {
        let unique = name;
        for (let n = 2; used.has(unique.toLowerCase()); n++) unique = name.replace(/(\.[^.]+)?$/, ` (${n})$1`);
        used.add(unique.toLowerCase());
        // Stored as it is: pictures, videos and PDFs are already compressed.
        const entry = new ZipPassThrough(unique);
        zip.add(entry);
        const reader = blob.stream().getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          entry.push(value);
        }
        entry.push(new Uint8Array(), true);
      }
      zip.end();
    })().catch(reject);
  });
  save({ name: "snapconvert.zip", blob: new Blob(parts, { type: "application/zip" }) });
}
