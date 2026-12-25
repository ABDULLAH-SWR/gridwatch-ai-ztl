"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TOTAL_MVA, stationById } from "@/lib/seed";
import { loadingState, mva, orderGate, pickShed } from "@/lib/ai/engine";
import { useStore } from "@/lib/store";
import { DecisionBadge } from "@/components/ui/Badges";
import { SingleLineDiagram } from "@/components/ui/SingleLineDiagram";

const st = stationById("TNG")!, avail = TOTAL_MVA("TNG"), load = mva(st.loadMW), need = Math.max(0, load - avail) * st.pf;
const { picks } = pickShed("TNG", need, new Set());
const shed = picks.reduce((a, p) => a + p.loadMW, 0), customers = picks.reduce((a, p) => a + p.customers, 0);
const after = (mva(st.loadMW - shed) / avail) * 100, gate = orderGate({ touchesT1: false, mw: shed, customers });
const f = (n: number) => n.toFixed(1);
const LINES: [string, string, string][] = [
  ["Load on the remaining transformer", `${f(st.loadMW)} MW / ${st.pf.toFixed(2)}`, `${f(load)} MVA`],
  ["Loading", `${f(load)} / ${avail} MVA`, `${f((load / avail) * 100)}%`],
  ["Load to shed", `(${f(load)} − ${avail}) × ${st.pf.toFixed(2)}`, `${f(need)} MW`],
  [`Open ${picks.map((p) => p.breakerId).join(" and ")}`, picks.map((p) => f(p.loadMW)).join(" + "), `${f(shed)} MW`],
  ["Loading after the shed", `${f(mva(st.loadMW - shed))} / ${avail} MVA`, `${f(after)}%`],
];

/** Hero board: the live Tongi diagram beside the engine's own arithmetic for the shed order. */
export function HeroBoard() {
  const { state } = useStore();
  const signed = picks.every((p) => state.openBreakers.includes(p.breakerId));
  return (
    <div className="board grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,17fr)_minmax(0,10fr)]">
      <div className="min-w-0 p-4 sm:p-6">
        <h2 className="mb-3 text-3xl">Tongi 132/33 kV after the 19:02 trip</h2>
        <SingleLineDiagram marked={picks.map((p) => p.breakerId)} />
      </div>
      <div className="flex min-w-0 flex-col border-t-2 border-ink bg-tile p-4 sm:p-6 lg:border-l-2 lg:border-t-0">
        <h2 className="text-3xl">The shed order, worked out</h2>
        <ol className="mt-3 flex-1">
          {LINES.map(([what, sum, out]) => (
            <li key={what} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-t border-seam py-2.5">
              <span className="col-span-2 font-bold">{what}</span><span className="reading text-muted">{sum}</span><span className="font-mono text-lg font-semibold tracking-tight">{out}</span>
            </li>
          ))}
        </ol>
        <div className="mt-2 border-t-2 border-ink pt-4">
          <p className="flex flex-wrap items-center gap-3">{signed ? <strong className="text-live">Signed by two engineers. Breakers open.</strong> : <><DecisionBadge decision={gate} /><span>{customers.toLocaleString("en-US")} customers, {loadingState(after) === "WATCH" ? "then Watch" : "then Normal"}</span></>}</p>
          <Link href="/demo-admin" className="link mt-3 inline-flex min-h-11 items-center gap-1.5">{signed ? "See the signed order" : "Sign this order in the engineer demo"}<ArrowRight aria-hidden className="size-4" /></Link>
        </div>
      </div>
    </div>
  );
}
