"use client";
import { useEffect, useSyncExternalStore } from "react";
import { CircleCheck, Info, OctagonX, TriangleAlert, X } from "lucide-react";

type Tone = "info" | "good" | "warn" | "bad";
interface Item { id: number; text: string; tone: Tone }
let items: Item[] = [];
let next = 1;
const EMPTY: Item[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const drop = (id: number) => { items = items.filter((i) => i.id !== id); emit(); };
/** Call from any client code: toast("Saved", "good"). */
export function toast(text: string, tone: Tone = "info") { items = [...items.slice(-2), { id: next++, text, tone }]; emit(); }

const ICON = { info: Info, good: CircleCheck, warn: TriangleAlert, bad: OctagonX };
const COLOR = { info: "text-hv", good: "text-live", warn: "text-caution", bad: "text-trip" };
function Row({ item }: { item: Item }) {
  useEffect(() => { const t = setTimeout(() => drop(item.id), 5000); return () => clearTimeout(t); }, [item.id]);
  const Icon = ICON[item.tone];
  return (
    <div className="toast tile flex items-start gap-3 border-ink p-3 shadow-[0_6px_20px_rgb(23_33_28/0.18)]">
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${COLOR[item.tone]}`} />
      <p className="flex-1 text-[0.95rem] leading-snug">{item.text}</p>
      <button type="button" aria-label="Dismiss message" onClick={() => drop(item.id)} className="-m-1 p-1"><X aria-hidden className="size-4" /></button>
    </div>
  );
}
export function Toaster() {
  const list = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => items, () => EMPTY);
  return <div role="status" aria-live="polite" className="no-print fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96">{list.map((i) => <Row key={i.id} item={i} />)}</div>;
}
