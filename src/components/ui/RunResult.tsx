"use client";
import type { RunResponse, SafetyVerdict, TraceStep } from "@/types/domain";
import { AGENT_NAMES } from "@/lib/ai/engine";
import { useStore } from "@/lib/store";
import { DecisionBadge, EngineBadge, LoadingBadge } from "@/components/ui/Badges";

const UNITS: Record<string, [string, string]> = {
  loadMW: ["Load", "MW"], loadMVA: ["Apparent load", "MVA"], loadingPct: ["Loading", "%"], remainingMVA: ["Capacity left", "MVA"], marginPct: ["Margin", "%"], nextWindowMarginPct: ["Next window margin", "%"],
  availableMVA: ["In service", "MVA"], needMW: ["Shed needed", "MW"], shedMW: ["Shed chosen", "MW"], customers: ["Customers", ""], afterPct: ["Loading after", "%"], ensMWh: ["Energy not served", "MWh"], exposureBDT: ["Exposure, BDT", ""],
  feederMW: ["Feeder load", "MW"], movedMVA: ["Load moved", "MVA"], tieLoadingPct: ["Tie loading", "%"], tieMarginPct: ["Tie margin", "%"], bidAmount: ["Bid", ""], ceiling: ["Physical ceiling", ""], overbidPct: ["Overbid", "%"], forgeryScore: ["Forgery score", ""], logsExamined: ["Logs examined", ""],
};
const WHOLE = new Set(["customers", "exposureBDT", "forgeryScore", "logsExamined"]);
export const fmtQty = (k: string, n: number) => `${n.toLocaleString("en-US", WHOLE.has(k) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${UNITS[k]?.[1] ? (UNITS[k][1] === "%" ? "%" : ` ${UNITS[k][1]}`) : ""}`;

export function Quantities({ verdict }: { verdict: SafetyVerdict }) {
  const rows = Object.entries(verdict.quantities);
  if (!rows.length) return null;
  return <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">{rows.map(([k, n]) => <div key={k} className="border-t border-seam py-2"><dt className="text-sm text-muted">{UNITS[k]?.[0] ?? k}</dt><dd className="font-mono text-lg font-semibold tracking-tight">{fmtQty(k, n)}</dd></div>)}</dl>;
}

export function TraceTimeline({ trace }: { trace: TraceStep[] }) {
  const { mask } = useStore();
  return (
    <ol className="relative ml-2 border-l-2 border-live">
      {trace.map((s) => (
        <li key={s.id} className="relative pl-6">
          <span aria-hidden className={`absolute -left-[8px] top-4 size-3.5 border-2 ${s.verdict === "BLOCK" ? "border-trip bg-tile" : "border-live bg-live"}`} />
          <details className="group border-b border-seam">
            <summary className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3 marker:content-none [&::-webkit-details-marker]:hidden">
              <span className="font-bold underline decoration-seam decoration-2 underline-offset-4 group-open:decoration-live">{s.title}</span><span className="text-sm text-muted">{AGENT_NAMES[s.agent]}</span>
              <span className="reading ml-auto text-muted">{s.latencyMs < 1 ? s.latencyMs.toFixed(3) : Math.round(s.latencyMs).toLocaleString("en-US")} ms</span>
              <span className={`reading font-semibold ${s.verdict === "BLOCK" ? "text-trip" : s.verdict.startsWith("HITL") ? "text-caution" : "text-live"}`}>{s.verdict}</span>
            </summary>
            <div className="space-y-3 pb-4">
              <p className="max-w-[75ch]">{mask(s.output)}</p>
              {s.formulas.length > 0 && <ul className="recess space-y-1 px-3 py-2">{s.formulas.map((f) => <li key={f} className="reading [overflow-wrap:anywhere]">{f}</li>)}</ul>}
              {Object.keys(s.inputs).length > 0 && <dl className="grid gap-x-4 gap-y-1 text-[0.95rem] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">{Object.entries(s.inputs).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="[overflow-wrap:anywhere]">{mask(v)}</dd></div>)}</dl>}
              {s.citations.length > 0 && <ul className="space-y-1 text-[0.95rem]">{s.citations.map((c) => <li key={c.docId}><span className="reading font-semibold text-hv">{c.docId} {c.clause}</span> {c.excerpt}</li>)}</ul>}
              <p className="text-sm text-muted">Rule {s.rule}. Confidence {s.confidence.toFixed(2)}.</p>
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}

/** Full result of one run: verdict, answer, numbers, citations and trace. Not wrapped in a tile, so place it inside one. */
export function RunResult({ run, showTrace = true }: { run: RunResponse; showTrace?: boolean }) {
  const { mask } = useStore();
  const v = run.safetyVerdict;
  return (
    <article className="space-y-6" aria-label={`Result: ${mask(v.title)}`}>
      <div>
        <div className="flex flex-wrap items-center gap-2"><DecisionBadge decision={v.decision} code />{v.loadingState && <LoadingBadge state={v.loadingState} />}<EngineBadge run={run} /></div>
        <h3 className="mt-4 text-3xl">{mask(v.title)}</h3>
        <p className="mt-3 max-w-[70ch] text-lg">{mask(run.answer)}</p>
        {v.nextWindow && <p className="mt-3 font-bold text-live">Next safe window: {v.nextWindow.time}, margin {v.nextWindow.marginPct.toFixed(1)}%</p>}
        {v.feeders && v.feeders.length > 0 && <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">{v.feeders.map((f) => <li key={f.id}><span className="reading font-semibold">{f.breakerId}</span> {f.name}, {f.loadMW.toFixed(1)} MW, tier {f.tier}</li>)}</ul>}
      </div>
      <Quantities verdict={v} />
      <p className="text-[0.95rem]">Confidence <strong className="reading">{v.confidence.toFixed(2)}</strong> against a threshold of <strong className="reading">{v.threshold.toFixed(2)}</strong>.</p>
      <div><h4 className="font-bold">Procedures cited</h4>{run.citations.length ? <ul className="mt-2 space-y-1.5">{run.citations.map((c) => <li key={c.docId}><span className="reading font-semibold text-hv">{c.docId} {c.clause}</span> <strong>{c.title}{c.userAdded ? " (added by you)" : ""}.</strong> {mask(c.excerpt)}</li>)}</ul> : <p className="mt-1 text-caution">Insufficient grounding: no procedure supports this answer.</p>}</div>
      {showTrace && <div><h4 className="mb-2 font-bold">Agent execution trace</h4><TraceTimeline trace={run.trace} /></div>}
    </article>
  );
}
