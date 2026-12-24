"use client";

import { useEffect } from "react";

/** Leans every .tilt card, and the 3D scene, towards the pointer. One listener for the whole page. */
export function Tilt() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let card: HTMLElement | null = null;
    let frame = 0;
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = event.target instanceof Element ? event.target.closest<HTMLElement>(".tilt") : null;
        if (card && card !== next) {
          card.style.removeProperty("--rx");
          card.style.removeProperty("--ry");
        }
        card = next;
        if (card) {
          const box = card.getBoundingClientRect();
          card.style.setProperty("--ry", `${((event.clientX - box.left) / box.width - 0.5) * 12}deg`);
          card.style.setProperty("--rx", `${(0.5 - (event.clientY - box.top) / box.height) * 12}deg`);
        }
        const stage = document.querySelector<HTMLElement>(".stage");
        stage?.style.setProperty("--tx", ((event.clientX / innerWidth) * 2 - 1).toFixed(3));
        stage?.style.setProperty("--ty", ((event.clientY / innerHeight) * 2 - 1).toFixed(3));
      });
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
    };
  }, []);
  return null;
}
