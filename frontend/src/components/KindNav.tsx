"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { hubOf, kinds, pageBySlug } from "@/config/formats";
import type { Dictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { KindIcon } from "./KindIcon";

/** One row of kinds. On phones it scrolls sideways, starting at the current one. */
export function KindNav({ lang, slug, label, names }: { lang: Locale; slug: string; label: string; names: Dictionary["kinds"] }) {
  const current = pageBySlug.get(slug)?.kind;
  const row = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = row.current;
    const active = list?.querySelector<HTMLElement>("[aria-current]");
    if (!list || !active) return;
    const [a, b] = [list.getBoundingClientRect(), active.getBoundingClientRect()];
    list.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2);
  }, [slug]);

  return (
    <nav aria-label={label} className="border-t border-line">
      <ul ref={row} className="scroll-row mx-auto flex w-full max-w-[1280px] gap-1 overflow-x-auto px-3 py-1.5">
        {kinds.map((kind) => {
          const page = hubOf(kind);
          return (
            <li key={kind} className={`shrink-0 first:ms-auto last:me-auto k-${kind}`}>
              <Link
                href={localePath(lang, page.slug)}
                aria-current={page.slug === slug ? "page" : kind === current ? "true" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors ${kind === current ? "bg-soft text-accent" : "text-muted hover:bg-hover"}`}
              >
                <span className="k-solid grid size-7 place-items-center rounded-lg"><KindIcon kind={kind} className="size-4" /></span>
                {names[kind]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
