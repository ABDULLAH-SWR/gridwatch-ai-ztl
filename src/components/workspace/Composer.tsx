"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import type { RunInput, StationId } from "@/types/domain";
import { FEEDERS, PLANTS, SUBSTATIONS, TRANSFORMERS, indexToTime } from "@/lib/seed";
import { useStore } from "@/lib/store";

const KINDS = [["CLEARANCE", "Maintenance clearance"], ["SHED", "Load shed"], ["ISOLATION", "Breaker isolation"], ["BID", "Feed-in bid"], ["LOG", "Maintenance log"], ["TEXT", "Free text"]] as const;
type Kind = (typeof KINDS)[number][0];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block min-w-0"><span className="label">{label}</span>{children}</label>;
}

export function Composer({ busy, onSubmit }: { busy: boolean; onSubmit: (input: RunInput) => void }) {
  const { state } = useStore();
  const [kind, setKind] = useState<Kind>("CLEARANCE");
  const [f, setF] = useState({ assetId: "TX-MIR-02", window: "14:00", workClass: "E", note: "", stationId: "TNG", hours: "2", breakerId: "BR-UTT-07", plantId: "PLT-SVR-PV", amount: "3200", hour: "14", logId: "LOG-7731", text: "" });
  const bind = (k: keyof typeof f) => ({ className: "field", value: f[k], onChange: (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value })) });
  const plant = PLANTS.find((p) => p.id === f.plantId)!;
  const unit = plant.kind === "solar" ? "kW" : "kWh";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (kind === "CLEARANCE") {
      const title = `Class ${f.workClass} work on ${f.assetId} at ${f.window}`;
      onSubmit({ text: f.note.trim() || title, request: { kind, title, assetId: f.assetId, stationId: f.assetId.split("-")[1] as StationId, window: f.window, workClass: f.workClass as "D" | "E", note: f.note.trim() || undefined } });
    } else if (kind === "SHED") {
      const title = `Load shed at ${SUBSTATIONS.find((s) => s.id === f.stationId)?.name} for ${f.hours} h`;
      onSubmit({ text: title, request: { kind, title, stationId: f.stationId as StationId, hours: Number(f.hours) } });
    } else if (kind === "ISOLATION") {
      const title = `Isolate ${f.breakerId} for ${f.hours} h`;
      onSubmit({ text: title, request: { kind, title, assetId: f.breakerId, stationId: f.breakerId.split("-")[1] as StationId, hours: Number(f.hours) } });
    } else if (kind === "BID") {
      const title = `${plant.name} bid of ${f.amount} ${unit} at ${indexToTime(Number(f.hour) * 2)}`;
      onSubmit({ text: title, request: { kind, title, plantId: plant.id, stationId: plant.stationId, amount: Number(f.amount), hour: Number(f.hour) } });
    } else if (kind === "LOG") {
      const title = `Integrity check for ${f.logId}`;
      onSubmit({ text: title, request: { kind, title, logId: f.logId } });
    } else onSubmit({ text: f.text.trim() });
  };
  const hours = <Field label="Duration in hours"><input type="number" min="0.5" max="24" step="0.5" required {...bind("hours")} /></Field>;

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Request type"><select className="field" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>{KINDS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
        {kind === "CLEARANCE" && <>
          <Field label="Transformer"><select {...bind("assetId")}>{TRANSFORMERS.filter((t) => t.status === "IN_SERVICE").map((t) => <option key={t.id}>{t.id}</option>)}</select></Field>
          <Field label="Window start"><select {...bind("window")}>{Array.from({ length: 48 }, (_, i) => <option key={i}>{indexToTime(i)}</option>)}</select></Field>
          <Field label="Work class"><select {...bind("workClass")}><option value="E">E, energised</option><option value="D">D, de-energised</option></select></Field>
          <Field label="Note (optional)"><input {...bind("note")} /></Field>
        </>}
        {kind === "SHED" && <><Field label="Station"><select {...bind("stationId")}>{SUBSTATIONS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>{hours}</>}
        {kind === "ISOLATION" && <><Field label="Breaker"><select {...bind("breakerId")}>{FEEDERS.map((d) => <option key={d.breakerId} value={d.breakerId}>{d.breakerId}, {d.name}</option>)}</select></Field>{hours}</>}
        {kind === "BID" && <>
          <Field label="Plant"><select {...bind("plantId")}>{PLANTS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label={`Amount in ${unit}`}><input type="number" min="1" step="any" required {...bind("amount")} /></Field>
          <Field label="Delivery hour"><select {...bind("hour")}>{Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{indexToTime(i * 2)}</option>)}</select></Field>
        </>}
        {kind === "LOG" && <Field label="Log ID"><select {...bind("logId")}>{state.logs.map((l) => <option key={l.id} value={l.id}>{l.id}, {l.assetId}</option>)}</select></Field>}
      </div>
      {kind === "TEXT" && <Field label="Your question or note"><textarea rows={4} required {...bind("text")} /></Field>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy || state.role === "Auditor"}>{busy ? "Running" : "Check request"}</button>
    </form>
  );
}
