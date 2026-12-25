"use client";
import { useState } from "react";
import type { AuditEntry } from "@/types/domain";
import { chainHash, firstBroken, GENESIS } from "@/lib/hash";
import { fmtTs, useStore } from "@/lib/store";
import { Drawer } from "@/components/ui/Drawer";
import { PageHeader } from "@/components/ui/Page";
import { toast } from "@/components/ui/Toast";
import { download } from "@/components/governance/download";

const COLS = ["seq", "ts", "actor", "action", "target", "decision", "detail", "prevHash", "hash"] as const;
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
const toCsv = (rows: AuditEntry[]) => [COLS.join(","), ...rows.map((r) => COLS.map((c) => cell(r[c])).join(","))].join("\r\n");
const uniq = (list: string[]) => [...new Set(list)].sort();

export function AuditView() {
  const { state, mask } = useStore();
  const [q, setQ] = useState(""), [action, setAction] = useState(""), [decision, setDecision] = useState(""), [actor, setActor] = useState("");
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const [copy, setCopy] = useState<AuditEntry[] | null>(null);
  const [verified, setVerified] = useState("");

  const chain = copy ?? state.audit;
  const broken = copy ? firstBroken(copy) : -1;
  const bad = copy && broken >= 0 ? copy[broken] : null;
  const needle = q.trim().toLowerCase();
  const rows = chain
    .filter((e) => (!action || e.action === action) && (!decision || e.decision === decision) && (!actor || e.actor === actor) && (!needle || `${e.seq} ${e.ts} ${e.actor} ${e.action} ${e.target} ${e.decision} ${e.detail}`.toLowerCase().includes(needle)))
    .reverse();

  const verify = () => {
    const i = firstBroken(state.audit);
    const msg = i < 0 ? `Chain intact: all ${state.audit.length} entries match their hashes.` : `Chain broken at seq ${state.audit[i].seq}.`;
    setVerified(msg);
    toast(msg, i < 0 ? "good" : "bad");
  };
  const tamper = () => {
    if (!state.audit.length) return;
    const at = Math.floor(state.audit.length / 2);
    setCopy(state.audit.map((e, i) => (i === at ? { ...e, detail: `${e.detail} (altered after signing)` } : { ...e })));
    setQ(""); setAction(""); setDecision(""); setActor("");
    toast("Altered one entry on a copy. The real chain is unchanged.", "warn");
  };
  const save = (kind: "csv" | "json") => {
    download(`gridwatch-audit${copy ? "-tampered-copy" : ""}.${kind}`, kind === "csv" ? toCsv(rows) : JSON.stringify(rows, null, 2), kind === "csv" ? "text/csv" : "application/json");
    toast(`${rows.length} entries exported as ${kind.toUpperCase()}`, "good");
  };
  const select = (id: string, label: string, value: string, set: (v: string) => void, options: string[]) => (
    <div><label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="field" value={value} onChange={(e) => set(e.target.value)}><option value="">All</option>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select></div>
  );

  return (
    <>
      <PageHeader title="Audit log" lead="Every run, signature and setting change, newest first. Each entry carries the hash of the one before it, so an edit anywhere shows up.">
        <button type="button" className="btn btn-primary" onClick={verify}>Verify chain</button>
        {copy ? <button type="button" className="btn" onClick={() => { setCopy(null); toast("Copy discarded"); }}>Discard copy</button> : <button type="button" className="btn" onClick={tamper}>Simulate tamper</button>}
      </PageHeader>
      <div className="wrap space-y-5">
        {verified && <p role="status" className="recess px-4 py-3 font-bold">{verified}</p>}
        {copy && bad && (
          <div role="alert" className="rounded-[3px] bg-trip-tint p-4">
            <h2 className="text-trip">Copy broken at seq {bad.seq}</h2>
            <p className="mt-2">You are looking at an altered copy. The stored log has not changed.</p>
            <dl className="mt-3 space-y-2">
              <div><dt className="font-bold">Expected hash (recomputed from the entry)</dt><dd className="reading [overflow-wrap:anywhere]">{chainHash(bad)}</dd></div>
              <div><dt className="font-bold">Stored hash</dt><dd className="reading [overflow-wrap:anywhere]">{bad.hash}</dd></div>
              {bad.prevHash !== (broken ? copy[broken - 1].hash : GENESIS) && <div><dt className="font-bold">Previous-hash link</dt><dd>Does not match the entry before it.</dd></div>}
            </dl>
          </div>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <div><label className="label" htmlFor="a-q">Search</label><input id="a-q" type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="REQ-2402, signature, TX-TNG-01" /></div>
          {select("a-action", "Action", action, setAction, uniq(chain.map((e) => e.action)))}
          {select("a-decision", "Decision", decision, setDecision, uniq(chain.map((e) => e.decision)))}
          {select("a-actor", "Actor", actor, setActor, uniq(chain.map((e) => e.actor)))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="flex-1 basis-40 font-bold" role="status">{rows.length} of {chain.length} entries</p>
          <button type="button" className="btn btn-sm" disabled={!rows.length} onClick={() => save("csv")}>Export CSV</button>
          <button type="button" className="btn btn-sm" disabled={!rows.length} onClick={() => save("json")}>Export JSON</button>
        </div>
        <div className="tile overflow-x-auto" tabIndex={0} role="region" aria-label="Audit entries">
          <table className="tbl min-w-[54rem]">
            <thead><tr><th>Seq</th><th>Time (Dhaka)</th><th>Actor</th><th>Action</th><th>Target</th><th>Decision</th><th>Detail</th></tr></thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.seq} className={bad?.seq === e.seq ? "bg-trip-tint" : ""}>
                  <td><button type="button" className="link reading" onClick={() => setOpen(e)} aria-label={`Open entry ${e.seq}`}>{e.seq}</button>{bad?.seq === e.seq && <strong className="block whitespace-nowrap text-trip">First broken</strong>}</td>
                  <td className="reading whitespace-nowrap">{fmtTs(e.ts)}</td>
                  <td className="reading">{e.actor}</td>
                  <td className="reading">{e.action}</td>
                  <td className="reading">{mask(e.target)}</td>
                  <td className={`reading font-semibold ${e.decision === "BLOCK" ? "text-trip" : e.decision.startsWith("HITL") ? "text-caution" : e.decision === "AUTO_CLEAR" ? "text-live" : "text-muted"}`}>{e.decision}</td>
                  <td className="min-w-64">{mask(e.detail)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="p-6 text-muted">No entry matches these filters.</p>}
        </div>
      </div>
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `Entry ${open.seq}` : "Entry"}>
        {open && (
          <div className="space-y-4">
            <div><h3>Previous hash</h3><p className="reading mt-1 [overflow-wrap:anywhere]">{open.prevHash}</p></div>
            <div><h3>Hash</h3><p className="reading mt-1 [overflow-wrap:anywhere]">{open.hash}</p></div>
            <div><h3>Entry JSON</h3><pre className="recess reading mt-1 whitespace-pre-wrap p-3 [overflow-wrap:anywhere]">{mask(JSON.stringify({ ...open, prevHash: undefined, hash: undefined }, null, 2))}</pre></div>
          </div>
        )}
      </Drawer>
    </>
  );
}
