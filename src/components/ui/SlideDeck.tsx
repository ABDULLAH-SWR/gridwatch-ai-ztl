"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Maximize } from "lucide-react";

export interface Slide { title: string; body: ReactNode; notes?: string }
/** Keyboard-driven deck: arrows, Home, End. The heading renders from `title`; `body` fills the rest of the frame. */
export function SlideDeck({ slides, label }: { slides: Slide[]; label: string }) {
  const [i, setI] = useState(0);
  const go = useCallback((n: number) => setI(Math.max(0, Math.min(slides.length - 1, n))), [slides.length]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,select,textarea")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(i + 1); else if (e.key === "ArrowLeft" || e.key === "PageUp") go(i - 1); else if (e.key === "Home") go(0); else if (e.key === "End") go(slides.length - 1);
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [go, i, slides.length]);
  const s = slides[i];
  return (
    <section aria-roledescription="carousel" aria-label={label} className="wrap">
      <div id="deck-frame" className="tile flex min-h-[26rem] flex-col border-ink p-6 sm:p-10 lg:aspect-video lg:min-h-0" aria-live="polite">
        <h2 className="max-w-[24ch] text-4xl sm:text-6xl">{s.title}</h2>
        <div className="mt-6 flex min-h-0 flex-1 flex-col justify-start text-lg lg:justify-center lg:text-xl">{s.body}</div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={() => go(i - 1)} disabled={i === 0}><ChevronLeft aria-hidden className="size-5" />Previous</button>
        <button type="button" className="btn btn-primary" onClick={() => go(i + 1)} disabled={i === slides.length - 1}>Next<ChevronRight aria-hidden className="size-5" /></button>
        <span className="reading">{i + 1} / {slides.length}</span>
        <div className="flex flex-1 flex-wrap justify-end gap-1.5">{slides.map((x, n) => <button key={x.title} type="button" aria-label={`Slide ${n + 1}: ${x.title}`} aria-current={n === i} onClick={() => go(n)} className="grid size-7 place-items-center"><span className={`size-3.5 border-2 border-ink ${n === i ? "bg-ink" : ""}`} /></button>)}</div>
        <button type="button" className="btn" onClick={() => document.getElementById("deck-frame")?.requestFullscreen?.()}><Maximize aria-hidden className="size-4" />Full screen</button>
      </div>
      {s.notes && <p className="mt-4 max-w-[75ch] text-muted"><strong className="text-ink">Speaker note.</strong> {s.notes}</p>}
    </section>
  );
}
