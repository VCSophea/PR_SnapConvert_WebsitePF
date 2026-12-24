import type { Format } from "@/config/formats";

// An empty string means "same origin", which is how production runs behind Caddy.
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(readonly key: "limited" | "network" | "failed") {
    super(key);
  }
}

export const apiUrl = (path: string) => `${API_URL}${path}`;

export type FeedbackKind = "problem" | "idea" | "praise";

export async function sendFeedback(data: { kind: FeedbackKind; message: string; contact: string; trap: string }) {
  // Tells us which page and language it is about. Never anything about the visitor's files.
  const page = window.location.pathname.replace(/[^\w/-]/g, "").slice(0, 80) || "/";
  const res = await fetch(apiUrl("/api/feedback"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, page }),
  }).catch(() => {
    throw new ApiError("network");
  });
  if (!res.ok) throw new ApiError(res.status === 429 ? "limited" : "failed");
}

/** Counts a conversion for the usage report: formats, number and size. Never a file name. */
export function reportUse(event: { source: Format; target: Format; result: "done" | "failed"; count: number; bytes: number }) {
  void fetch(apiUrl("/api/events"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
    keepalive: true,
  }).catch(() => {});
}
