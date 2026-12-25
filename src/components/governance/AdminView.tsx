"use client";
import { useState } from "react";
import type { AgentKey, Role, RunResponse, Workflow } from "@/types/domain";
import { AGENT_NAMES } from "@/lib/ai/engine";
import { can, fmtTs, useStore } from "@/lib/store";
import { ApprovalQueue } from "@/components/ui/ApprovalQueue";
import { DecisionBadge, Glyph } from "@/components/ui/Badges";
import { PageHeader, RoleNotice } from "@/components/ui/Page";
import { RunResult } from "@/components/ui/RunResult";

const LOCKED: AgentKey[] = ["orchestrator", "guardian"];
const ROLES: Role[] = ["End User", "Operations Admin", "Auditor"];
const ACTS = [
  ["submit", "Submit requests and run agents"], ["knowledge", "Edit knowledge and memory, purge data"],
  ["sign", "Sign or reject orders, restore breakers"], ["configure", "Change agents, thresholds, policy controls, workflows"],
] as const;

/** Saves on release, so one drag writes one audit entry. */
function Threshold({ id, label, value, disabled, onSave }: { id: string; label: string; value: number; disabled: boolean; onSave: (n: number) => void }) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;
  const commit = () => { if (draft !== null && draft !== value) onSave(draft); setDraft(null); };
  return (
    <div>
      <label className="label" htmlFor={id}>{label}: <span className="reading">{shown.toFixed(2)}</span></label>
      <input id={id} type="range" min={0.5} max={0.95} step={0.01} className="h-9 w-full max-w-md" disabled={disabled} value={shown}
        onChange={(e) => setDraft(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
    </div>
  );
}

function WorkflowRow({ wf }: { wf: Workflow }) {
  const { state, runWorkflow, updateWorkflow } = useStore();
  const [result, setResult] = useState<RunResponse | null>(null), [busy, setBusy] = useState(false);
  const admin = can(state.role, "configure");
  const run = async () => { setBusy(true); const r = await runWorkflow(wf.id); if (r) setResult(r.response); setBusy(false); };
  const steps = [["Trigger", wf.trigger], ["Condition", wf.condition], ["Multi-Agent Action", wf.action], ["HITL Gate", wf.gate], ["Audit Log", wf.audit]];
  return (
    <li className="border-b border-seam p-4 last:border-0 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="basis-full sm:flex-1 sm:basis-auto"><span className="reading">{wf.id}</span> {wf.name}</h3>
        <label className="flex min-h-9 items-center gap-2 font-bold"><input type="checkbox" className="size-4" checked={wf.enabled} disabled={!admin} onChange={(e) => updateWorkflow(wf.id, { enabled: e.target.checked })} />{wf.enabled ? "Enabled" : "Off"}<span className="sr-only">: {wf.name}</span></label>
        <button type="button" className="btn btn-primary btn-sm" disabled={!admin || !wf.enabled || busy} onClick={run}>{busy ? "Running" : "Run Now"}<span className="sr-only">: {wf.name}</span></button>
      </div>
      <ol className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-2 md:grid-cols-[repeat(5,minmax(0,1fr))]">
        {steps.map(([k, v], i) => <li key={k} className="border-t-2 border-live pt-2"><strong className="block text-sm">{i + 1}. {k}</strong><span className="text-[0.95rem]">{v}</span></li>)}
      </ol>
      <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2">
        <div className="min-w-0 flex-1 basis-60"><Threshold id={`t-${wf.id}`} label={`${wf.id} confidence threshold`} value={wf.threshold} disabled={!admin} onSave={(n) => updateWorkflow(wf.id, { threshold: n })} /></div>
        {wf.lastRun ? <p className="flex flex-wrap items-center gap-2 text-sm">Last run {fmtTs(wf.lastRun.at)} <DecisionBadge decision={wf.lastRun.decision} /></p> : <p className="text-sm text-muted">Not run yet.</p>}
      </div>
      {result && <div className="recess mt-4 p-4"><RunResult run={result} /></div>}
    </li>
  );
}

export function AdminView() {
  const { state, updateSettings } = useStore();
  const admin = can(state.role, "configure");
  const agents = state.settings.agents;
  return (
    <>
      <PageHeader title="Admin controls" lead="Switch agents, set how sure the system must be, run the five workflows and sign what is waiting." />
      <div className="wrap space-y-10">
        <RoleNotice act="configure" />
        <section aria-labelledby="agents-h">
          <h2 id="agents-h" className="mb-4">Agents</h2>
          <div className="tile p-5">
            <ul>
              {(Object.keys(AGENT_NAMES) as AgentKey[]).map((k) => {
                const locked = LOCKED.includes(k), on = locked || agents[k];
                return (
                  <li key={k} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-seam py-3">
                    <label className="flex min-h-9 flex-1 basis-60 items-center gap-3 font-bold"><input type="checkbox" className="size-4" checked={on} disabled={locked || !admin} onChange={(e) => updateSettings({ agents: { ...agents, [k]: e.target.checked } })} />{AGENT_NAMES[k]}</label>
                    <span className={`inline-flex items-center gap-2 ${on ? "text-live" : "text-caution"}`}><Glyph closed={on} />{locked ? "Always on" : on ? "On" : "Paused: a human must sign its rule results"}</span>
                  </li>
                );
              })}
            </ul>
            <div className="pt-4">
              <Threshold id="global-threshold" label="Global confidence threshold" value={state.settings.confidenceThreshold} disabled={!admin} onSave={(n) => updateSettings({ confidenceThreshold: n })} />
              <p className="text-sm text-muted">Below this figure an automatic clearance becomes a one-signature review.</p>
            </div>
          </div>
        </section>
        <section aria-labelledby="wf-h">
          <h2 id="wf-h" className="mb-4">Workflows</h2>
          <ul className="tile">{state.workflows.map((w) => <WorkflowRow key={w.id} wf={w} />)}</ul>
        </section>
        <section aria-labelledby="rbac-h">
          <h2 id="rbac-h" className="mb-4">Who can do what</h2>
          <div className="tile overflow-x-auto" tabIndex={0} role="region" aria-label="Access matrix">
            <table className="tbl min-w-[36rem]">
              <thead><tr><th>Action</th>{ROLES.map((r) => <th key={r}>{r}{r === state.role ? " (you)" : ""}</th>)}</tr></thead>
              <tbody>
                {ACTS.map(([act, label]) => <tr key={act}><td>{label}</td>{ROLES.map((r) => <td key={r}><span className={`inline-flex items-center gap-2 font-bold ${can(r, act) ? "text-live" : "text-muted"}`}><Glyph closed={can(r, act)} />{can(r, act) ? "Yes" : "No"}</span></td>)}</tr>)}
                <tr><td>Read, export and verify the audit log; toggle the screen mask</td>{ROLES.map((r) => <td key={r}><span className="inline-flex items-center gap-2 font-bold text-live"><Glyph closed />Yes</span></td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 max-w-[75ch] text-sm text-muted">Roles are a demo switch in the header. There is no login, so this shows the access rules and does not protect them.</p>
        </section>
        <ApprovalQueue />
      </div>
    </>
  );
}
