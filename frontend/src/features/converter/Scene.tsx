"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { formatName, info, kinds, type Format } from "@/config/formats";
import { KindIcon } from "@/components/KindIcon";

const sides = ["translateZ(H)", "rotateY(90deg) translateZ(H)", "rotateY(180deg) translateZ(H)", "rotateY(-90deg) translateZ(H)", "rotateX(90deg) translateZ(H)", "rotateX(-90deg) translateZ(H)"];
const mixed: Format[] = ["jpg", "mp4", "pdf", "mp3", "docx", "csv"];
const short = (format: Format) => (formatName(format).length > 5 ? format.toUpperCase() : formatName(format));

/** A turning cube of formats with the six kinds circling it. Only decoration, so screen readers skip it. */
export function Scene({ faces = mixed, busy }: { faces?: Format[]; busy: boolean }) {
  const root = useRef<HTMLDivElement>(null);

  // Speeding up the running animation avoids the jump that a new duration would cause.
  useEffect(() => {
    for (const animation of root.current?.getAnimations({ subtree: true }) ?? []) animation.updatePlaybackRate(busy ? 5 : 1);
  }, [busy]);

  return (
    <div ref={root} className="stage mx-auto" aria-hidden dir="ltr">
      <div className="stage-tilt">
        <div className="ring">
          {kinds.map((kind, i) => (
            <span key={kind} className="spoke" style={{ "--a": `${i * 60}deg`, "--y": `${i % 2 ? -14 : 14}px` } as CSSProperties}>
              <span className={`chip k-${kind}`}><KindIcon kind={kind} className="size-5" /></span>
            </span>
          ))}
        </div>
        <div className="cube">
          {sides.map((side, i) => {
            const format = faces[i % faces.length];
            return (
              <span key={side} className={`cube-face k-${info(format).kind}`} style={{ transform: side.replace("H", "calc(var(--s) / 2)") }}>
                {short(format)}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
