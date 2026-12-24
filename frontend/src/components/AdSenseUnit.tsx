"use client";

import { useEffect, useRef } from "react";
import { adsenseClient } from "@/config/ads";

export function AdSenseUnit({ slotId }: { slotId: string }) {
  const pushed = useRef(false);

  useEffect(() => {
    if (pushed.current) return;
    pushed.current = true;
    const w = window as unknown as { adsbygoogle?: unknown[] };
    (w.adsbygoogle ??= []).push({});
  }, []);

  return (
    <ins
      className="adsbygoogle block h-full w-full"
      data-ad-client={adsenseClient}
      data-ad-slot={slotId}
    />
  );
}
