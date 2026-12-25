"use client";
import { useEffect, useState } from "react";
import type { Notice } from "@/types/domain";
import { stationById } from "@/lib/seed";
import { fmtTs, useStore } from "@/lib/store";

export function NoticeList({ notices }: { notices: Notice[] }) {
  const { mask } = useStore();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0), id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
  const left = (due: string) => {
    if (now === null) return "Counting down";
    const s = Math.floor((Date.parse(due) - now) / 1000);
    return s <= 0 ? "Overdue" : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s left`;
  };
  return (
    <ul className="space-y-4">
      {notices.map((n) => (
        <li key={n.id} className="border-t border-seam pt-3">
          <p className="flex flex-wrap items-baseline justify-between gap-2"><strong>{stationById(n.stationId)?.name} regulator notice</strong><span className="reading font-semibold text-caution">{left(n.dueAt)}</span></p>
          <p className="text-sm text-muted">Due {fmtTs(n.dueAt)}</p>
          <details className="mt-2"><summary className="link">Read the draft</summary><p className="recess mt-2 whitespace-pre-line p-3 [overflow-wrap:anywhere]">{mask(n.body)}</p></details>
        </li>
      ))}
    </ul>
  );
}
