"use client";
import { useState, type FormEvent } from "react";
import type { Settings } from "@/types/domain";
import { retrieve, type Retrieved } from "@/lib/ai/engine";
import { can, useStore } from "@/lib/store";
import { KbDocForm } from "@/components/ui/KbDocForm";
import { PageHeader, RoleNotice } from "@/components/ui/Page";
import { toast } from "@/components/ui/Toast";
import { download } from "@/components/governance/download";

const RESIDENCY: Settings["residency"][] = ["BD-Dhaka / South Asia", "EU-Frankfurt", "US-East", "Local Edge"];
const SCHEMA = [
  ["AuditEntry", "seq, ts, actor, action, target, decision, detail, prevHash, hash", "Redacted text only. Kept through a purge."],
  ["WorkRequest", "id, kind, title, requesterId, status, createdAt, assetId, window", "Deleted by purge."],
  ["ApprovalItem", "id, title, requesterId, required, signatures, state, verdict", "Deleted by purge."],
  ["MemoryEntry", "id, text, tags, pinned, createdAt, policy", "Deleted by purge."],
  ["KbDoc", "id, title, tags, version, owner, effective, clauses, policy", "Purge deletes documents you added."],
  ["Settings", "confidenceThreshold, maskPii, agents, residency, retentionDays, zeroTraining", "Kept."],
];
const FLOW = [
  ["Your browser", "State in localStorage"], ["API route (stateless)", "Request, documents, pinned memory"], ["Injection scan and rules", "Deterministic, on the server"],
  ["PII redaction", "Always on"], ["External model", "Gemini, or Groq on failure"], ["Echo check", "Reply must repeat the numbers"], ["Back to your browser", "Audit entries appended"],
];

export function DataView() {
  const { state, mask, removeKbDoc, updateSettings, exportData, purge } = useStore();
  const [query, setQuery] = useState(""), [results, setResults] = useState<Retrieved[] | null>(null), [confirm, setConfirm] = useState(false);
  const admin = can(state.role, "configure"), editor = can(state.role, "knowledge");
  const docs = [...state.kbDocs].sort((a, b) => Number(!!b.userAdded) - Number(!!a.userAdded));
  const test = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return toast("Type a question to test retrieval.", "warn");
    const found = retrieve(query, "QUESTION", state.kbDocs);
    setResults(found);
    toast(`${found.length} documents matched`);
  };
  return (
    <>
      <PageHeader title="Data and knowledge" lead="What the agents read, where your data goes, and how to take it with you or delete it." />
      <div className="wrap space-y-10">
        <section aria-labelledby="add-h">
          <h2 id="add-h" className="mb-4">Add a procedure</h2>
          <RoleNotice act="knowledge" />
          {editor && <KbDocForm />}
        </section>
        <section aria-labelledby="kb-h">
          <h2 id="kb-h" className="mb-4">Knowledge base ({docs.length})</h2>
          <ul className="tile">
            {docs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-start gap-3 border-b border-seam px-4 py-2 last:border-0">
                <details className="min-w-0 flex-1 basis-60">
                  <summary className="py-2"><span className="reading font-semibold text-hv">{d.id}</span> <strong>{mask(d.title)}</strong>{d.userAdded && <span className="font-bold text-live"> (added by you)</span>}</summary>
                  <p className="text-sm text-muted">Version {d.version}, effective {d.effective}, owner {mask(d.owner)}.</p>
                  <ul className="my-2 space-y-1">{d.clauses.map((c) => <li key={c.no}><span className="reading font-semibold">{c.no}</span> {mask(c.text)}</li>)}</ul>
                  {d.policy && <p className="recess reading mb-2 px-3 py-2 [overflow-wrap:anywhere]">Policy limits: {Object.entries(d.policy).map(([k, v]) => `${k} = ${Array.isArray(v) ? v.join(", ") : v}`).join("; ")}</p>}
                </details>
                {d.userAdded && <button type="button" className="btn btn-sm" disabled={!editor} onClick={() => removeKbDoc(d.id)}>Remove<span className="sr-only"> {d.id}</span></button>}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="ret-h">
          <h2 id="ret-h" className="mb-4">Retrieval tester</h2>
          <div className="tile p-5">
            <form onSubmit={test} className="flex flex-wrap items-end gap-3">
              <div className="min-w-0 flex-1 basis-60"><label className="label" htmlFor="ret-q">Question</label><input id="ret-q" className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Which feeders are protected from shedding?" /></div>
              <button type="submit" className="btn btn-primary">Test retrieval</button>
            </form>
            {results && (results.length ? (
              <ol className="mt-4">{results.map((r) => <li key={r.doc.id} className="border-t border-seam py-3"><p><span className="reading font-semibold text-hv">{r.doc.id} {r.citation.clause}</span> <strong>{mask(r.doc.title)}</strong> <span className="reading">score {r.score}, {r.matched} terms matched</span></p><p className="mt-1">{mask(r.citation.excerpt)}</p></li>)}</ol>
            ) : <p className="mt-4 font-bold text-caution">Insufficient grounding: no procedure matched.</p>)}
          </div>
        </section>
        <section aria-labelledby="line-h">
          <h2 id="line-h" className="mb-4">Schema and lineage</h2>
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="tile overflow-x-auto" tabIndex={0} role="region" aria-label="Data types">
              <table className="tbl min-w-[36rem]"><thead><tr><th>Type</th><th>Fields</th><th>On purge</th></tr></thead>
                <tbody>{SCHEMA.map(([t, f, p]) => <tr key={t}><td className="reading font-semibold">{t}</td><td className="reading">{f}</td><td>{p}</td></tr>)}</tbody></table>
            </div>
            <svg viewBox={`0 0 320 ${FLOW.length * 68}`} className="mx-auto w-full max-w-sm" role="img" aria-label={`Data lineage: ${FLOW.map((f) => f[0]).join(", then ")}. Redaction happens before the external model.`}>
              {FLOW.map(([title, note], i) => (
                <g key={title} transform={`translate(0 ${i * 68})`}>
                  <rect x="4" y="2" width="312" height="48" rx="3" fill={i === 3 ? "#d5e6d8" : "#f3f5ee"} stroke={i === 4 ? "#3b3f8f" : "#1f6b45"} strokeWidth={i === 3 || i === 4 ? 3 : 1.5} strokeDasharray={i === 4 ? "6 4" : undefined} />
                  <text x="160" y="23" textAnchor="middle" fontSize="15" fontWeight="700" fill="#17211c">{title}</text>
                  <text x="160" y="41" textAnchor="middle" fontSize="12" fill="#46534a">{note}</text>
                  {i < FLOW.length - 1 && <path d="M160 50v18m-5-7 5 7 5-7" fill="none" stroke="#17211c" strokeWidth="1.5" />}
                </g>
              ))}
            </svg>
          </div>
        </section>
        <section aria-labelledby="mine-h">
          <h2 id="mine-h" className="mb-4">Your data</h2>
          <div className="tile p-5">
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-primary" onClick={() => download("gridwatch-my-data.json", exportData(), "application/json")}>Export My Data (JSON)</button>
              <button type="button" className="btn" disabled={!editor} onClick={() => setConfirm(true)}>Right-to-Delete / Purge</button>
            </div>
            {confirm && editor && (
              <div role="alert" className="mt-4 rounded-[3px] bg-trip-tint p-4">
                <p className="font-bold text-trip">Delete all requests, memory, approvals, notices and documents you added? The redacted audit log stays.</p>
                <div className="mt-3 flex flex-wrap gap-3"><button type="button" className="btn btn-trip" onClick={() => { purge(); setConfirm(false); setResults(null); }}>Delete the data</button><button type="button" className="btn" onClick={() => setConfirm(false)}>Keep it</button></div>
              </div>
            )}
          </div>
        </section>
        <section aria-labelledby="pol-h">
          <h2 id="pol-h" className="mb-2">Simulated Policy Control (Production Blueprint)</h2>
          <p className="mb-4 max-w-[75ch]">These settings are saved and logged. In this demo they do not move data, delete it on a schedule or bind any model provider.</p>
          <RoleNotice act="configure" />
          <div className="tile grid grid-cols-[minmax(0,1fr)] gap-4 p-5 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
            <div><label className="label" htmlFor="residency">Data Residency</label><select id="residency" className="field" disabled={!admin} value={state.settings.residency} onChange={(e) => updateSettings({ residency: e.target.value as Settings["residency"] })}>{RESIDENCY.map((r) => <option key={r}>{r}</option>)}</select></div>
            <div><label className="label" htmlFor="retention">Retention Policy</label><select id="retention" className="field" disabled={!admin} value={state.settings.retentionDays} onChange={(e) => updateSettings({ retentionDays: Number(e.target.value) })}>{[30, 90, 180, 365].map((n) => <option key={n} value={n}>{n} days</option>)}</select></div>
            <label className="flex min-h-9 items-center gap-3 font-bold"><input type="checkbox" className="size-4" disabled={!admin} checked={state.settings.zeroTraining} onChange={(e) => updateSettings({ zeroTraining: e.target.checked })} />Zero-Model-Training</label>
          </div>
        </section>
      </div>
    </>
  );
}
