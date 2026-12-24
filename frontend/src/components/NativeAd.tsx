"use client";

import { useEffect, useRef, useState } from "react";

type Props = { src: string; containerId: string; label: string; className?: string };

/** Adsterra Native Banner. It fills the div with the matching id, in our page. Phone layout: .native-ad in globals.css. */
export function NativeAd({ src, containerId, label, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Added by hand so it runs again after a language or platform switch, which doesn't reload the page.
    const container = document.createElement("div");
    container.id = containerId;
    const script = document.createElement("script");
    script.async = true;
    script.src = src;
    script.dataset.cfasync = "false";
    el.append(container, script);
    // Ad blocker, or no ad for this visitor: don't leave a blank gap.
    const timer = setTimeout(() => setEmpty(!container.childElementCount), 10_000);
    return () => {
      clearTimeout(timer);
      el.replaceChildren();
    };
  }, [src, containerId]);

  return (
    <aside aria-label={label} hidden={empty} className={`wrap ${className}`}>
      <p className="mb-1 text-center text-xs text-muted">{label}</p>
      <div ref={box} className="native-ad min-h-[400px] md:min-h-[250px]" />
    </aside>
  );
}
