"use client";

import { Bug, CircleAlert, CircleCheck, Heart, Lightbulb, LoaderCircle, MessageCircle, Send, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Dictionary } from "@/i18n";
import { ApiError, sendFeedback, type FeedbackKind } from "@/services/api";

const kinds = [
  ["problem", Bug],
  ["idea", Lightbulb],
  ["praise", Heart],
] as const satisfies readonly (readonly [FeedbackKind, unknown])[];

type Status = "idle" | "sending" | "sent";

interface Props {
  t: Dictionary["feedback"];
  errors: Pick<Dictionary["errors"], "limited" | "network">;
  close: string;
}

export function FeedbackButton({ t, errors, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [kind, setKind] = useState<FeedbackKind>("problem");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [trap, setTrap] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [scrolled, setScrolled] = useState(false);

  // On a phone it would cover the Download button, so there it waits until the visitor scrolls.
  useEffect(() => {
    const show = () => setScrolled(true);
    window.addEventListener("scroll", show, { once: true, passive: true });
    return () => window.removeEventListener("scroll", show);
  }, []);

  function open() {
    if (status === "sent") setStatus("idle");
    setError("");
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === "sending") return;
    if (!message.trim()) {
      setError(t.empty);
      box.current?.focus();
      return;
    }
    setError("");
    setStatus("sending");
    try {
      await sendFeedback({ kind, message, contact, trap });
      setMessage("");
      setStatus("sent");
    } catch (err) {
      const key = err instanceof ApiError ? err.key : "failed";
      setError(key === "limited" || key === "network" ? errors[key] : t.failed);
      setStatus("idle"); // the text stays, so nothing has to be written twice
    }
  }

  const field =
    "w-full rounded-xl border border-line bg-page px-3 text-base outline-none placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/30";

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className={`btn btn-primary fixed end-4 bottom-4 z-20 min-h-12 rounded-full max-sm:size-12 max-sm:px-0 shadow-xl ring-1 ring-white/20 ${scrolled ? "" : "max-sm:invisible"}`}
      >
        <MessageCircle className="size-5" aria-hidden /> <span className="max-sm:sr-only">{t.button}</span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="feedback-title"
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="card m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain text-ink shadow-2xl backdrop:bg-slate-950/60"
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id="feedback-title" className="heading pt-1.5 text-xl">{t.title}</h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label={close} className="btn -me-2 size-11 shrink-0 px-0 text-muted hover:bg-hover">
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <div role="status">
            {status === "sent" && (
              <div className="grid justify-items-center gap-2 pt-4 pb-3 text-center">
                <CircleCheck className="size-14 text-emerald-600 dark:text-emerald-400" aria-hidden />
                <p className="text-lg font-bold">{t.sent}</p>
                <p className="text-muted">{t.sentText}</p>
              </div>
            )}
          </div>

          {status === "sent" ? (
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-outline mt-3 w-full">{close}</button>
          ) : (
            <form onSubmit={submit} noValidate className="mt-1 grid gap-4">
              <p className="text-sm leading-relaxed text-muted">{t.text}</p>
              <fieldset className="grid grid-cols-3 gap-2">
                <legend className="sr-only">{t.title}</legend>
                {kinds.map(([id, Icon]) => (
                  <label
                    key={id}
                    className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-line p-2 text-center text-sm font-semibold hover:bg-hover has-checked:border-accent has-checked:bg-soft has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
                  >
                    <input type="radio" name="kind" value={id} checked={kind === id} onChange={() => setKind(id)} className="sr-only" />
                    <Icon className="size-6" aria-hidden /> {t[id]}
                  </label>
                ))}
              </fieldset>
              <label className="grid gap-1.5 text-sm font-semibold">
                {t.message}
                <textarea
                  ref={box}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  maxLength={1000}
                  dir="auto"
                  placeholder={t.placeholder}
                  aria-invalid={error === t.empty}
                  aria-describedby="feedback-error"
                  className={`${field} resize-y py-2.5 font-normal`}
                />
              </label>
              <label className="grid gap-1.5 text-sm font-semibold">
                {t.contact}
                <input
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  maxLength={100}
                  dir="auto"
                  autoComplete="email"
                  placeholder={t.contactHint}
                  className={`${field} min-h-12 font-normal`}
                />
              </label>
              {/* Only bots see this field and fill it in. */}
              <input value={trap} onChange={(e) => setTrap(e.target.value)} name="leave-empty" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
              <p id="feedback-error" role="alert" className="text-sm font-medium text-danger empty:hidden">
                {error && (
                  <span className="flex items-start gap-2">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
                  </span>
                )}
              </p>
              <button type="submit" disabled={status === "sending"} className="btn btn-primary min-h-12 text-base">
                {status === "sending" ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Send className="size-5 rtl:-scale-x-100" aria-hidden />}
                {status === "sending" ? t.sending : t.send}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
