"use client";
import type { ReactNode } from "react";
import { Play } from "lucide-react";

export function ScenarioRow({ code, title, says, busy, running, active, onRun, children }: { code: string; title: string; says: string; busy: boolean; running: boolean; active: boolean; onRun: () => void; children?: ReactNode }) {
  return (
    <li className="border-b border-seam p-4 last:border-0">
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-2">{says}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className={`btn ${active ? "" : "btn-primary"}`} disabled={busy} onClick={onRun}><Play aria-hidden className="size-4" />{running ? "Running" : `Run ${code}`}</button>
        {active && <span className="font-bold text-live">Shown in the result</span>}
        {children}
      </div>
    </li>
  );
}
export function Skeleton({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-4">
      <p className="font-bold">{label}</p>
      {["w-1/3", "w-full", "w-5/6", "w-2/3"].map((w) => <div key={w} className={`recess h-6 animate-pulse ${w}`} />)}
    </div>
  );
}
