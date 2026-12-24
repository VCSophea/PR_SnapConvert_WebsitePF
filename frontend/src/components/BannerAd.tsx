"use client";

import { useEffect, useRef, useState } from "react";
import type { Banner } from "@/config/ads";

type Props = { phone?: Banner; desktop?: Banner; label: string; className?: string };

/** Runs in the ad's own frame. Tells the page when no ad came (ad blocker, or none for this visitor). */
const reportEmpty = `setTimeout(function(){if(!document.querySelector("iframe,img,ins,a"))parent.postMessage("ad-empty","*")},10000)`;

const html = ({ key, width, height }: Banner) => `<!doctype html><body style="margin:0;overflow:hidden">
<script>atOptions=${JSON.stringify({ key, format: "iframe", height, width, params: {} })};${reportEmpty}</script>
<script data-cfasync="false" src="https://bauval.org/22/${key}"></script></body>`;

/** Adsterra banner. Only the size for this screen is requested, so hidden ads never count as views. */
export function BannerAd({ phone, desktop, label, className = "" }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [wide, setWide] = useState<boolean>();
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const update = () => {
      setWide(query.matches);
      setEmpty(false);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.data === "ad-empty" && e.source === frame.current?.contentWindow) setEmpty(true);
    };
    update();
    query.addEventListener("change", update);
    window.addEventListener("message", onMessage);
    return () => {
      query.removeEventListener("change", update);
      window.removeEventListener("message", onMessage);
    };
  }, []);

  const banner = wide === undefined ? undefined : wide ? desktop : phone;
  if (empty || (wide !== undefined && !banner)) return null;

  return (
    <aside aria-label={label} className={`flex flex-col items-center ${className}`}>
      <p className="mb-1 text-xs text-muted">{label}</p>
      {/* Until the screen size is known, reserve the phone height so the page doesn't jump. */}
      <div style={{ width: banner?.width, height: (banner ?? phone ?? desktop)?.height }}>
        {banner && (
          <iframe
            key={banner.key}
            ref={frame}
            title={label}
            loading="lazy"
            width={banner.width}
            height={banner.height}
            className="border-0"
            style={{ colorScheme: "light" }}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            srcDoc={html(banner)}
          />
        )}
      </div>
    </aside>
  );
}
