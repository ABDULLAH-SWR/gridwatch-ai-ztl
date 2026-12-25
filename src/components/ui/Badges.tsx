import { CircleCheck, Cpu, OctagonX, Radio, User, Users } from "lucide-react";
import type { Decision, ItemStatus, LoadingState, RunResponse, Tier } from "@/types/domain";

const base = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-[3px] px-2 py-1 text-sm font-bold leading-none";
const DEC = {
  AUTO_CLEAR: { t: "Auto-clear", c: "bg-live-tint text-live", I: CircleCheck }, HITL_SINGLE: { t: "One signature", c: "bg-caution-tint text-caution", I: User },
  HITL_DUAL: { t: "Two signatures", c: "bg-hv-tint text-hv", I: Users }, BLOCK: { t: "Blocked", c: "bg-trip-tint text-trip", I: OctagonX },
} as const;
export function DecisionBadge({ decision, code }: { decision: Decision; code?: boolean }) {
  const d = DEC[decision];
  return <span className={`${base} ${d.c}`}><d.I aria-hidden className="size-4" />{d.t}{code && <span className="reading font-normal">{decision}</span>}</span>;
}
/** "Live Model (name)" or "Fallback Mode". Show wherever an answer appears. */
export function EngineBadge({ run }: { run: Pick<RunResponse, "engine" | "modelUsed"> | null | undefined }) {
  if (!run) return <span className={`${base} bg-recess text-ink`}><Cpu aria-hidden className="size-4" />No run yet</span>;
  return run.engine === "live"
    ? <span title={`Live Model (${run.modelUsed})`} className={`${base} max-w-full bg-live-tint text-live`}><Radio aria-hidden className="size-4 shrink-0" /><span className="truncate py-0.5">Live Model ({run.modelUsed})</span></span>
    : <span className={`${base} bg-caution-tint text-caution`}><Cpu aria-hidden className="size-4" />Fallback Mode</span>;
}
const STATUS: Record<ItemStatus, [string, string]> = {
  OPEN: ["Open", "text-hv"], PENDING_REVIEW: ["In review", "text-caution"], CLEARED: ["Cleared", "text-live"], BLOCKED: ["Blocked", "text-trip"], REJECTED: ["Rejected", "text-trip"], QUARANTINED: ["Quarantined", "text-trip"],
};
export function StatusBadge({ status }: { status: ItemStatus }) {
  const [t, c] = STATUS[status], solid = status !== "OPEN" && status !== "PENDING_REVIEW";
  return <span className={`inline-flex items-center gap-2 whitespace-nowrap font-bold ${c}`}><Glyph closed={solid} />{t}</span>;
}
/** Breaker convention: filled square is closed, hollow square is open. */
export function Glyph({ closed }: { closed: boolean }) {
  return <span aria-hidden className={`inline-block size-3 shrink-0 border-2 border-current ${closed ? "bg-current" : ""}`} />;
}
export function LoadingBadge({ state }: { state: LoadingState }) {
  const c = { NORMAL: "bg-live-tint text-live", WATCH: "bg-caution-tint text-caution", EMERGENCY: "bg-trip-tint text-trip", TRIP_RISK: "bg-trip text-white" }[state];
  return <span className={`${base} ${c}`}>{{ NORMAL: "Normal", WATCH: "Watch", EMERGENCY: "Emergency", TRIP_RISK: "Trip risk" }[state]}</span>;
}
export function TierBadge({ tier }: { tier: Tier }) {
  return <span className={`${base} ${tier === "T1" ? "bg-hv text-white" : "bg-recess text-ink"}`}>{tier}</span>;
}
