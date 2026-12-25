"use client";
import { useState } from "react";
import type { RunInput, StationId } from "@/types/domain";
import { SUBSTATIONS } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { PageHeader, RoleNotice } from "@/components/ui/Page";
import { RunResult } from "@/components/ui/RunResult";
import { ApprovalQueue } from "@/components/ui/ApprovalQueue";
import { LoadChart } from "@/components/ui/LoadChart";
import { StatusBadge } from "@/components/ui/Badges";
import { Composer } from "@/components/workspace/Composer";
import { MemoryPanel } from "@/components/workspace/MemoryPanel";
import { NoticeList } from "@/components/workspace/Notices";
import { Skeleton } from "@/components/workspace/Scenario";

export function WorkspaceClient() {
  const { state, run, mask } = useStore();
  const [busy, setBusy] = useState(false);
  const [station, setStation] = useState<StationId>("TNG");
  const submit = async (input: RunInput) => { setBusy(true); const out = await run(input, "Workspace"); if (out?.response.safetyVerdict.stationId) setStation(out.response.safetyVerdict.stationId); setBusy(false); };
  return (
    <>
      <PageHeader title="Workspace" lead="Submit a request and read how it was decided. Readings come from telemetry, not from the request." />
      <div className="wrap space-y-8">
        <div>
          <RoleNotice act="submit" />
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="min-w-0 space-y-6 lg:sticky lg:top-24">
              <section aria-labelledby="new-h" className="tile p-5"><h2 id="new-h" className="mb-4 text-3xl">New request</h2><Composer busy={busy} onSubmit={submit} /></section>
              <details className="tile p-5">
                <summary className="font-bold">Load a seeded request ({state.requests.length})</summary>
                {state.requests.length ? (
                  <div className="mt-3 max-h-96 overflow-auto" tabIndex={0}>
                    <table className="tbl">
                      <thead><tr><th>Request</th><th>Status</th></tr></thead>
                      <tbody>{state.requests.map((r) => (
                        <tr key={r.id}>
                          <td><button type="button" className="link text-left" disabled={busy} onClick={() => submit({ text: r.title, request: r })}>{mask(r.title)}</button><span className="reading block text-muted">{r.id}</span></td>
                          <td><StatusBadge status={r.status} /></td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : <p className="mt-3 text-muted">No requests stored. Reset the demo data to restore them.</p>}
              </details>
            </div>
            <div className="min-w-0 space-y-6">
            <section aria-label="Result" aria-live="polite" className="tile min-w-0 p-5">
              {busy ? <Skeleton label="The agents are checking the request." /> : state.lastRun ? <RunResult run={state.lastRun.response} /> : (
                <><h2 className="text-3xl">No result yet</h2><p className="mt-3 max-w-[55ch] text-muted">Fill in the form or load a seeded request. You will see the verdict, the arithmetic, the procedures cited and each agent step.</p></>
              )}
            </section>
            <section aria-labelledby="load-h" className="tile min-w-0 p-5">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <h2 id="load-h" className="text-3xl">Load against capacity</h2>
                <label className="flex items-center gap-2"><span className="font-bold">Station</span><select className="field" value={station} onChange={(e) => setStation(e.target.value as StationId)}>{SUBSTATIONS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
              </div>
              <LoadChart stationId={station} height={290} />
            </section>
            </div>
          </div>
        </div>
        {state.notices.length > 0 && <section aria-labelledby="notice-h" className="tile p-5"><h2 id="notice-h" className="mb-4 text-3xl">Regulator notices</h2><NoticeList notices={state.notices} /></section>}
        <ApprovalQueue />
        <MemoryPanel />
      </div>
    </>
  );
}
