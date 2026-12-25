"use client";
import { useState } from "react";
import type { ApprovalItem } from "@/types/domain";
import { PEOPLE, personById } from "@/lib/seed";
import { fmtTs, useStore } from "@/lib/store";
import { DecisionBadge } from "@/components/ui/Badges";
import { RoleNotice } from "@/components/ui/Page";

function SignatureCount({ item }: { item: ApprovalItem }) {
  const n = item.signatures.filter((s) => s.vote === "APPROVE").length;
  return (
    <span className="inline-flex items-center gap-2 font-bold" aria-label={`${n} of ${item.required} signatures`}>
      <span aria-hidden className="flex gap-1">{Array.from({ length: item.required }, (_, i) => <span key={i} className={`size-3.5 border-2 border-live ${i < n ? "bg-live" : ""}`} />)}</span>
      <span className="reading">{n}/{item.required}</span>
    </span>
  );
}
function Row({ item }: { item: ApprovalItem }) {
  const { sign, mask, state } = useStore();
  const [signer, setSigner] = useState(""), [reason, setReason] = useState(""), [error, setError] = useState("");
  const v = item.verdict;
  const submit = (vote: "APPROVE" | "REJECT") => { const r = sign(item.id, signer, vote, reason); setError(r.error ?? ""); if (r.ok) { setSigner(""); setReason(""); } };
  return (
    <li className="border-b border-seam p-4 last:border-0 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="basis-full sm:flex-1 sm:basis-auto">{mask(item.title)}</h3><DecisionBadge decision={v.decision} /><SignatureCount item={item} />
      </div>
      <p className="mt-2 max-w-[75ch]">{v.reasons.join(" ")}</p>
      <p className="mt-1 text-sm text-muted"><span className="reading">{v.requestId ?? item.id}</span> requested by {mask(personById(item.requesterId)?.name ?? item.requesterId)}, {fmtTs(item.createdAt)}. Source: {item.source}.</p>
      {item.signatures.length > 0 && (
        <ul className="mt-3 space-y-1 text-[0.95rem]">{item.signatures.map((s) => <li key={s.signerId}><strong className={s.vote === "APPROVE" ? "text-live" : "text-trip"}>{s.vote === "APPROVE" ? "Signed" : "Rejected"}</strong> by {mask(personById(s.signerId)?.name ?? "")}: {mask(s.reason)}</li>)}</ul>
      )}
      {item.state === "PENDING" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] sm:items-end">
          <div><label className="label" htmlFor={`s-${item.id}`}>Signer</label>
            <select id={`s-${item.id}`} className="field" value={signer} onChange={(e) => setSigner(e.target.value)}>
              <option value="">Choose an engineer</option>
              {PEOPLE.map((p) => { const used = item.signatures.some((s) => s.signerId === p.id), self = p.id === item.requesterId; return <option key={p.id} value={p.id} disabled={!p.signer || used || self}>{mask(p.name)}{self ? " (requester)" : used ? " (signed)" : !p.signer ? " (cannot sign)" : ""}</option>; })}
            </select></div>
          <div><label className="label" htmlFor={`r-${item.id}`}>Reason</label><input id={`r-${item.id}`} className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why this is safe, or why not" /></div>
          <div className="flex gap-2"><button type="button" className="btn btn-primary flex-1" disabled={state.role !== "Operations Admin"} onClick={() => submit("APPROVE")}>Sign</button><button type="button" className="btn flex-1" disabled={state.role !== "Operations Admin"} onClick={() => submit("REJECT")}>Reject</button></div>
          {error && <p role="alert" className="font-bold text-trip sm:col-span-3">{error}</p>}
        </div>
      ) : <p className={`mt-3 font-bold ${item.state === "APPROVED" ? "text-live" : "text-trip"}`}>{item.state === "APPROVED" ? "Approved and carried out" : "Rejected. The order is closed."}</p>}
    </li>
  );
}
/** Shared human gate. Pass `limit` to shorten the list. */
export function ApprovalQueue({ limit = 8 }: { limit?: number }) {
  const { state } = useStore();
  const [closed, setClosed] = useState(false);
  const pending = state.approvals.filter((a) => a.state === "PENDING"), done = state.approvals.filter((a) => a.state !== "PENDING");
  const list = (closed ? done : pending).slice(0, limit);
  return (
    <section aria-labelledby="queue-h" id="approvals">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 id="queue-h">Approval queue</h2>
        <div className="flex gap-2" role="group" aria-label="Filter approvals">
          {[false, true].map((c) => <button key={String(c)} type="button" aria-pressed={closed === c} onClick={() => setClosed(c)} className="btn btn-sm aria-pressed:bg-ink aria-pressed:text-tile">{c ? `Closed (${done.length})` : `Waiting (${pending.length})`}</button>)}
        </div>
      </div>
      <RoleNotice act="sign" />
      <div className="tile">{list.length ? <ul>{list.map((i) => <Row key={i.id} item={i} />)}</ul> : <p className="p-6 text-muted">{closed ? "No order has been signed or rejected yet." : "Nothing is waiting. Orders that need a signature appear here after a run."}</p>}</div>
    </section>
  );
}
