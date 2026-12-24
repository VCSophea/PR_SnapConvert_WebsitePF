"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useLayoutEffect } from "react";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
// React drops the "dark" class when it rebuilds <html>: on a language switch, or when the host adds
// its own code to the page (Netlify's free badge). So the choice is kept here and applied again.
let current: boolean | null = null;

/** The same rule as themeScript. */
function prefersDark() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem("theme");
  } catch {
    // Storage is blocked: follow the device.
  }
  return saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeToggle({ label }: { label: string }) {
  useBeforePaint(() => {
    current ??= prefersDark();
    document.documentElement.classList.toggle("dark", current);
  }, []);

  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    current = dark;
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      // Storage can be blocked. The choice then lasts until the page is reloaded.
    }
  }
  // The icons are switched in CSS because the server can't know the visitor's theme.
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="btn btn-outline size-11 px-0">
      <Moon className="size-[18px] dark:hidden" aria-hidden />
      <Sun className="hidden size-[18px] dark:block" aria-hidden />
    </button>
  );
}
