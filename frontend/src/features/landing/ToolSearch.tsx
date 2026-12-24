"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { KindIcon } from "@/components/KindIcon";
import type { Kind } from "@/config/formats";

export interface Entry {
  href: string;
  name: string;
  kind: Kind;
  /** Other words for it, in lower case. */
  words: string;
}

const clean = (text: string) => text.toLowerCase().normalize("NFKC").replace(/[.\-_/→>]+/g, " ");
// "convert heic into jpg" and "heic jpg" mean the same.
const filler = new Set(["to", "into", "in", "the", "a", "my", "convert", "converter", "file", "files", "free", "online"]);

/** Finds a tool while typing. The cards below stay until something is typed, and work without scripts. */
export function ToolSearch({ entries, placeholder, none, clear, children }: { entries: Entry[]; placeholder: string; none: string; clear: string; children: ReactNode }) {
  const [text, setText] = useState("");
  const found = useMemo(() => {
    const all = clean(text).split(/\s+/).filter(Boolean);
    const words = all.filter((word) => !filler.has(word));
    if (!all.length) return null;
    const wanted = words.length ? words : all;
    const list = entries.filter((e) => wanted.every((word) => e.words.includes(word)));
    // "heic" should list what starts with HEIC first.
    return list.sort((a, b) => Number(b.words.startsWith(wanted[0])) - Number(a.words.startsWith(wanted[0]))).slice(0, 24);
  }, [text, entries]);

  return (
    <>
      <div role="search" className="relative mx-auto mt-6 max-w-xl">
        <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <input type="text" enterKeyHint="search" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setText("")} placeholder={placeholder} aria-label={placeholder} autoComplete="off" spellCheck={false}
          className="min-h-14 w-full rounded-2xl border border-line bg-surface ps-12 pe-12 text-base font-medium shadow-sm outline-none placeholder:text-muted focus:border-brand focus:ring-4 focus:ring-brand/20" />
        {text && (
          <button type="button" onClick={() => setText("")} aria-label={clear} className="absolute end-1.5 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-xl text-muted hover:bg-hover"><X className="size-4" aria-hidden /></button>
        )}
      </div>
      <div role="status">
        {found && (found.length ? (
          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {found.map((e) => (
              <li key={e.href} className={`k-${e.kind}`}>
                <Link href={e.href} prefetch={false} className="card flex min-h-14 items-center gap-3 p-2.5 font-semibold transition-colors hover:border-(--k)">
                  <span className="k-solid grid size-9 shrink-0 place-items-center rounded-xl"><KindIcon kind={e.kind} className="size-4" /></span>
                  {e.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="mt-6 text-center text-muted">{none}</p>)}
      </div>
      <div hidden={Boolean(found)}>{children}</div>
    </>
  );
}
