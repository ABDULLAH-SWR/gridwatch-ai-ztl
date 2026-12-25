"use client";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { PF, SUBSTATIONS, FEEDERS, TOTAL_MVA } from "@/lib/seed";
import { DEMO_TARGETS, selectKpis, useStore } from "@/lib/store";
import { loadingState } from "@/lib/ai/engine";
import { LoadingBadge } from "@/components/ui/Badges";
import { Table } from "./Table";

export function Kpis() {
  const { state } = useStore();
  const k = selectKpis(state);
  const now = [
    `${k.runs} runs logged: ${k.cleared} auto-cleared, ${k.reviewed} sent to review, ${k.blocked} blocked`,
    k.dualOrders ? `${k.dualPct.toFixed(0)}% of ${k.dualOrders} approved two-signature orders` : "No two-signature order approved yet",
    `${k.notices} notices drafted, ${k.openBreakers} breakers open`,
    `${k.piiRedactions} redaction events logged`,
  ];
  return <Table label="Demo targets and current board figures" head={["Outcome", "Before", "Demo targets", "On this board now"]} rows={DEMO_TARGETS.map((t, i) => [<strong key="l">{t.label}</strong>, t.before, <span key="t" className="reading">{t.target}</span>, now[i]])} />;
}

/** Track runs to 160%; the ink tick marks 100% of capacity in service. */
function LoadBar({ pct }: { pct: number }) {
  const tone = pct >= 100 ? "bg-trip" : pct >= 80 ? "bg-caution" : "bg-live";
  return (
    <span className="flex items-center gap-3"><span className="reading w-14 text-right">{pct.toFixed(1)}%</span>
      <span aria-hidden className="recess relative h-3.5 w-32"><span className={`absolute inset-y-0 left-0 ${tone}`} style={{ width: `${Math.min(100, pct / 1.6)}%` }} /><span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: "62.5%" }} /></span></span>
  );
}

export function Stations() {
  const { state } = useStore();
  const rows = SUBSTATIONS.map((s) => {
    const load = s.loadMW - FEEDERS.filter((f) => f.stationId === s.id && state.openBreakers.includes(f.breakerId)).reduce((a, f) => a + f.loadMW, 0);
    const mva = load / PF, avail = TOTAL_MVA(s.id), pct = (mva / avail) * 100;
    return [<strong key="n">{s.name}</strong>, load.toFixed(1), mva.toFixed(1), `${avail} MVA`, <LoadBar key="p" pct={pct} />, <LoadingBadge key="b" state={loadingState(pct)} />];
  });
  return <Table label="Station loading" head={["Station", "Load MW", "MVA", "In service", "Loading", "State"]} rows={rows} />;
}

interface HealthBody { status: string; checks: { sha256: boolean; gemini: boolean; groq: boolean } }
export function Health() {
  const [data, setData] = useState<HealthBody | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const load = useCallback(() => fetch("/api/health", { cache: "no-store" })
    .then((r) => { if (!r.ok) throw new Error(`The server answered ${r.status}.`); return r.json() as Promise<HealthBody>; })
    .then((d) => { setData(d); setError(""); })
    .catch((e: unknown) => { setData(null); setError(e instanceof Error ? e.message : "The request failed."); })
    .finally(() => setBusy(false)), []);
  useEffect(() => { void load(); }, [load]);
  const rows: [string, boolean, string, string][] = data ? [
    ["Server", data.status === "ok", "Responding", "Not healthy"],
    ["Hash check", data.checks.sha256, "SHA-256 matches", "SHA-256 mismatch"],
    ["Gemini key", data.checks.gemini, "Present", "Not set"],
    ["Groq key", data.checks.groq, "Present", "Not set"],
  ] : [];
  return (
    <div className="tile p-5">
      <h2 className="text-3xl">Server health</h2>
      <div aria-live="polite" className="mt-3">
        {busy && <p>Checking /api/health.</p>}
        {!busy && error && <p className="font-bold text-trip">Health check failed. {error}</p>}
        {!busy && data && <dl>{rows.map(([name, ok, yes, no]) => <div key={name} className="flex justify-between gap-4 border-b border-seam py-2"><dt>{name}</dt><dd className={`font-bold ${ok ? "text-live" : "text-caution"}`}>{ok ? yes : no}</dd></div>)}</dl>}
      </div>
      <button type="button" className="btn btn-sm mt-4" disabled={busy} onClick={() => { setBusy(true); void load(); }}><RefreshCw aria-hidden className="size-4" />Check again</button>
    </div>
  );
}
