"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { formatName, info, type Format } from "@/config/formats";
import { KindIcon } from "@/components/KindIcon";
import { logo } from "@/config/logo";

/** What goes in and what comes out. */
export type Flow = [from: Format, to: Format][];

const TURNS = 4;
const mixed: Flow = [["heic", "jpg"], ["mov", "mp4"], ["docx", "pdf"], ["wav", "mp3"]];
const short = (format: Format) => (formatName(format).length > 5 ? format.toUpperCase() : formatName(format));

function Mark() {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="#fff" strokeWidth={logo.stroke} strokeLinecap="round" strokeLinejoin="round">
      <path d={logo.path} />
    </svg>
  );
}

/**
 * Files slide into a cube on the left and come out converted on the right. The cube turns one side at a time and
 * rests in between, so its labels can be read. Only decoration, so screen readers skip it.
 */
export function Scene({ flow = mixed, busy }: { flow?: Flow; busy: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const steps = Array.from({ length: TURNS }, (_, i) => flow[i % flow.length]);
  // One conversion shows both of its formats side by side; several show their results.
  const faces = steps.map(([from, to], i) => (flow.length === 1 && i % 2 === 0 ? from : to));

  // Speeding up the running animation avoids the jump that a new duration would cause.
  useEffect(() => {
    for (const animation of root.current?.getAnimations({ subtree: true }) ?? []) animation.updatePlaybackRate(busy ? 4 : 1);
  }, [busy]);

  // Nothing moves while it's scrolled out of view, which saves battery.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const watcher = new IntersectionObserver(([entry]) => element.toggleAttribute("data-paused", !entry.isIntersecting));
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);

  const card = (format: Format, side: "in" | "out", i: number) => (
    <span key={side + i} className={`file file-${side} k-${info(format).kind}`} style={{ "--i": i } as CSSProperties}>
      <KindIcon kind={info(format).kind} className="size-4" />
      {short(format)}
    </span>
  );

  return (
    <div ref={root} className="stage mx-auto" aria-hidden dir="ltr">
      {steps.map(([from], i) => card(from, "in", i))}
      {steps.map(([, to], i) => card(to, "out", i))}
      <div className="stage-tilt">
        <div className="cube">
          {faces.map((format, i) => (
            <span key={i} className={`cube-side k-${info(format).kind}`} style={{ "--r": `rotateY(${i * 90}deg)` } as CSSProperties}>
              <KindIcon kind={info(format).kind} className="size-6" />
              {short(format)}
            </span>
          ))}
          <span className="cube-side cube-cap" style={{ "--r": "rotateX(90deg)" } as CSSProperties}><Mark /></span>
          <span className="cube-side cube-cap" style={{ "--r": "rotateX(-90deg)" } as CSSProperties} />
        </div>
      </div>
    </div>
  );
}
