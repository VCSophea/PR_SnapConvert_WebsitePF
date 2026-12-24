/**
 * ─────────────────────────────  PASTE YOUR AD CODE HERE  ─────────────────────────────
 *
 * Adsterra Banner: copy the key, width and height from its code.
 *   top: { type: "banner", phone: { key: "…", width: 320, height: 50 }, desktop: { … } },
 *   Leave out phone or desktop to show nothing there. Desktop starts at 768px.
 *
 * Adsterra Native Banner:
 *   middle: { type: "native", src: "https://…", containerId: "container-…" },
 *   Use it in one slot only. Its size is set by .native-ad in globals.css, so keep 4:1 in Adsterra.
 *
 * Google AdSense:
 *   1. Set NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-… in .env (this loads the AdSense script).
 *   2. top: { type: "adsense", slotId: "1234567890" },
 *
 * Page-wide formats (Social Bar, popunder) don't use a slot: put their address in pageScripts below.
 *
 * Real ads never load on localhost, so your own testing doesn't count as views.
 *
 * Slots left as null show nothing in production, or a labelled box when
 * NEXT_PUBLIC_SHOW_AD_PLACEHOLDERS=true.
 */
import { site } from "./site";

export type AdSlot = "top" | "middle" | "bottom" | "sidebar";

export type Banner = { key: string; width: number; height: number };

export type AdUnit =
  | { type: "banner"; phone?: Banner; desktop?: Banner }
  | { type: "native"; src: string; containerId: string }
  | { type: "adsense"; slotId: string };

const banner300x250: Banner = { key: "ad4647af20ca458253fe8e6c85fd787b", width: 300, height: 250 };

/** These units belong to snapconvert.space. Another address needs its own from Adsterra. */
export const adUnits: Record<AdSlot, AdUnit | null> = {
  // Under the converter
  top: {
    type: "banner",
    phone: { key: "b10c5943235d8347d8b6532b05f47895", width: 320, height: 50 },
    desktop: { key: "25d4623b4363c813e6eeb84885975ff2", width: 728, height: 90 },
  },
  // Native Banner, below "How it works": 4 across on desktop. The box grows to fit it.
  middle: {
    type: "native",
    src: "https://bauval.org/21/6fc958b4cabe18a78eb5e162c86f0bc2",
    containerId: "container-6fc958b4cabe18a78eb5e162c86f0bc2",
  },
  bottom: { type: "banner", phone: banner300x250, desktop: banner300x250 },
  // Beside the FAQ, from 1024px up
  sidebar: { type: "banner", desktop: { key: "0c5f4e68b43faa879b476d6a0c8d2266", width: 160, height: 600 } },
};

/** Loaded on the converter pages only, not on the legal pages. Empty the list to turn them off. */
export const pageScripts: string[] = [
  "https://bauval.org/14/35f51780765ce09df83ea99dc9c9d32b", // Social Bar
];

export const adsLive = !/\/\/(localhost|127\.0\.0\.1)/.test(site.url);
export const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "";
export const showAdPlaceholders = process.env.NEXT_PUBLIC_SHOW_AD_PLACEHOLDERS === "true";
