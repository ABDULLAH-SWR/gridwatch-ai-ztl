"use client";
import { useState } from "react";
import type { RequestInput, RunResponse } from "@/types/domain";
import { SEED_REQUESTS } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/ui/Page";
import { LoadChart } from "@/components/ui/LoadChart";
import { RunResult } from "@/components/ui/RunResult";
import { KpiPanel } from "@/components/workspace/KpiPanel";
import { ScenarioRow, Skeleton } from "@/components/workspace/Scenario";

const SCENARIOS = [
  { code: "G1", id: "REQ-2401", title: "Oil sampling at Mirpur", says: "Energised oil sampling on TX-MIR-02 at 14:00 should clear automatically with a 20% margin." },
  { code: "G5", id: "REQ-2405", title: "Tap changer service at peak", says: "De-energising TX-MIR-03 at 19:00 should be blocked, with a safer window offered." },
  { code: "G6", id: "REQ-2411", title: "Inflated solar bid", says: "A 3,200 kW bid from Savar Solar should be blocked because the sunlight cannot produce it." },
];
const requestFor = (id: string): RequestInput => SEED_REQUESTS.find((r) => r.id === id)!;

export function DemoUserClient() {
  const { run, setRole, getState } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState<{ code: string; response: RunResponse } | null>(null);
  const go = async (code: string, request: RequestInput) => {
    if (getState().role !== "End User") setRole("End User");
    setBusy(code); setShown(null);
    const out = await run({ text: request.title ?? code, request }, "Coordinator demo");
    if (out) setShown({ code, response: out.response });
    setBusy(null);
  };
  const next = shown?.code === "G5" ? shown.response.safetyVerdict.nextWindow : undefined;
  return (
    <>
      <PageHeader title="Coordinator demo" lead="You are Nusrat Jahan, Substation Coordinator. Each button runs one request through the agents." />
      <div className="wrap space-y-8">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ol className="tile lg:sticky lg:top-24">
            {SCENARIOS.map((s) => <ScenarioRow key={s.code} code={s.code} title={s.title} says={s.says} busy={busy !== null} running={busy === s.code} active={shown?.code === s.code} onRun={() => go(s.code, requestFor(s.id))} />)}
          </ol>
          <section aria-label="Result" aria-live="polite" className="tile min-w-0 p-5">
            {busy ? <Skeleton label="The agents are checking the request." /> : shown ? (
              <div className="space-y-5">
                {next && <button type="button" className="btn btn-primary" onClick={() => go("G5", { ...requestFor("REQ-2405"), window: next.time })}>Resubmit for {next.time}</button>}
                <RunResult run={shown.response} />
              </div>
            ) : <div className="space-y-5"><p className="text-muted">Press a run button. The verdict, numbers, cited procedures and agent trace appear here.</p><h2 className="text-2xl">Mirpur load today</h2><p>With one 50 MVA transformer under work, 100 MVA is left to carry this curve. That is why 14:00 clears and 19:00 does not.</p><LoadChart stationId="MIR" outMVA={50} height={300} /></div>}
          </section>
        </div>
        <KpiPanel />
      </div>
    </>
  );
}
