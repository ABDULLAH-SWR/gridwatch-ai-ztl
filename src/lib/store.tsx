"use client";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type {
  ApprovalItem, AuditDraft, AuditEntry, Bid, KbDoc, MaintenanceLog, MemoryEntry, Notice, Policy, Role, RunInput, RunResponse,
  SafetyVerdict, Settings, Workflow, WorkRequest, ItemStatus,
} from "@/types/domain";
import { DEFAULT_SETTINGS, SCENARIO_NOW, SEED_AUDIT, SEED_BIDS, SEED_KB, SEED_LOGS, SEED_MEMORY, SEED_REQUESTS, SEED_WORKFLOWS, appendAudit, personById, stationById } from "@/lib/seed";
import { evaluate, scanInjection } from "@/lib/ai/engine";
import { redact } from "@/lib/ai/pii";
import { toast } from "@/components/ui/Toast";

const KEY = "gridwatch-ai-v1";
export const isoNow = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 19) + "+06:00";
/** "2026-12-24 19:05", always Dhaka time. */
export const fmtTs = (iso: string) => iso.slice(0, 16).replace("T", " ");

export interface SessionNote { id: string; at: string; text: string }
export interface LastRun { at: string; source: string; response: RunResponse }
export interface State {
  role: Role; requests: WorkRequest[]; bids: Bid[]; logs: MaintenanceLog[]; kbDocs: KbDoc[]; memory: MemoryEntry[]; session: SessionNote[];
  approvals: ApprovalItem[]; audit: AuditEntry[]; openBreakers: string[]; notices: Notice[]; settings: Settings; workflows: Workflow[]; lastRun: LastRun | null;
}

const seedApprovals = (): ApprovalItem[] => ["REQ-2404", "REQ-2407", "REQ-2413"].map((id, i) => {
  const r = SEED_REQUESTS.find((x) => x.id === id)!;
  const { verdict } = evaluate(r, { text: r.title, kbDocs: SEED_KB, pinnedMemory: SEED_MEMORY.filter((m) => m.pinned), settings: DEFAULT_SETTINGS });
  return { id: `APR-0${i + 1}`, title: r.title, requesterId: r.requesterId, required: verdict.decision === "HITL_DUAL" ? 2 : 1, signatures: [], state: "PENDING", createdAt: r.createdAt, verdict, source: "Seeded queue" };
});
const initialState = (): State => ({
  role: "Operations Admin", requests: SEED_REQUESTS.map((r) => (r.id === "REQ-2404" ? { ...r, status: "PENDING_REVIEW" } : r)), bids: SEED_BIDS, logs: SEED_LOGS, kbDocs: SEED_KB, memory: SEED_MEMORY, session: [],
  approvals: seedApprovals(), audit: SEED_AUDIT, openBreakers: [], notices: [], settings: DEFAULT_SETTINGS, workflows: SEED_WORKFLOWS, lastRun: null,
});

export type NewKbDoc = { title: string; tags: string[]; body: string; policy?: Policy };
export const can = (role: Role, act: "submit" | "sign" | "configure" | "knowledge") =>
  role === "Auditor" ? false : role === "Operations Admin" ? true : act === "submit" || act === "knowledge";

function createStore() {
  const initial = initialState();
  let state = initial;
  const subs = new Set<() => void>();
  const set = (patch: Partial<State> | ((s: State) => Partial<State>)) => {
    state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked: keep working in memory */ }
    subs.forEach((f) => f());
  };
  const append = (drafts: AuditDraft[]) => set((s) => ({ audit: appendAudit(s.audit, drafts.map((d) => ({ ...d, target: redact(d.target).text, detail: redact(d.detail).text }))) }));
  const actor = () => (state.role === "End User" ? "U-NJ" : state.role === "Auditor" ? "U-MA" : "ops-admin");
  const log = (action: string, target: string, detail: string, decision: AuditDraft["decision"] = "INFO", who = actor()) => append([{ ts: isoNow(), actor: who, action, target, decision, detail }]);
  const uid = (p: string) => `${p}-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;
  const deny = (why: string) => { toast(why, "warn"); return false; };
  const setStatus = (id: string | undefined, status: ItemStatus) => {
    if (!id) return;
    const r = state.requests.find((x) => x.id === id);
    set((s) => ({
      requests: s.requests.map((x) => (x.id === id ? { ...x, status } : x)),
      bids: r?.bidId ? s.bids.map((b) => (b.id === r.bidId ? { ...b, status } : b)) : s.bids,
      logs: r?.logId ? s.logs.map((l) => (l.id === r.logId ? { ...l, status } : l)) : s.logs,
    }));
  };

  /** Folds one API response into the store: audit, request status, approval item, session memory. */
  const absorb = (res: RunResponse, source: string, requesterId: string) => {
    const v = res.safetyVerdict;
    append(res.auditEntries);
    setStatus(v.requestId, v.quarantined ? "QUARANTINED" : v.decision === "BLOCK" ? "BLOCKED" : v.decision === "AUTO_CLEAR" ? "CLEARED" : "PENDING_REVIEW");
    let approvalId: string | undefined;
    if (v.decision === "HITL_SINGLE" || v.decision === "HITL_DUAL") {
      approvalId = uid("APR");
      const item: ApprovalItem = { id: approvalId, title: v.title, requesterId, required: v.decision === "HITL_DUAL" ? 2 : 1, signatures: [], state: "PENDING", createdAt: isoNow(), verdict: v, source };
      set((s) => ({ approvals: [item, ...s.approvals.filter((a) => !(a.state === "PENDING" && v.requestId && a.verdict.requestId === v.requestId))] }));
    }
    set((s) => ({
      lastRun: { at: isoNow(), source, response: res },
      session: [{ id: uid("SES"), at: isoNow(), text: `${v.title}: ${v.decision.replace("_", " ")}. ${v.reasons[0] ?? ""}` }, ...s.session].slice(0, 12),
    }));
    return approvalId;
  };
  const call = async (url: string, body: object): Promise<RunResponse> => {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? `The server answered ${r.status}.`);
    return r.json();
  };
  const context = () => ({ kbDocs: state.kbDocs, pinnedMemory: state.memory.filter((m) => m.pinned), settings: state.settings });

  const actions = {
    setRole(role: Role) { set({ role }); toast(`Viewing as ${role}`); },
    log,
    /** Runs the agents through POST /api/agents/run. Returns null when the call fails or the role is read-only. */
    async run(input: string | RunInput, source = "Workspace"): Promise<{ response: RunResponse; approvalId?: string } | null> {
      if (!can(state.role, "submit")) { deny("Auditor access is read-only. Switch role to submit a request."); return null; }
      try {
        const response = await call("/api/agents/run", { input, ...context() });
        const approvalId = absorb(response, source, (typeof input === "object" && input.request?.requesterId) || "U-NJ");
        toast(`${response.safetyVerdict.title}: ${DECISION_TEXT[response.safetyVerdict.decision]}`, response.safetyVerdict.decision === "BLOCK" ? "bad" : response.safetyVerdict.decision === "AUTO_CLEAR" ? "good" : "warn");
        return { response, approvalId };
      } catch (e) { toast(`The run did not finish. ${e instanceof Error ? e.message : ""} Try again.`, "bad"); return null; }
    },
    /** Runs a workflow through POST /api/workflows/execute, which answers with the same shape as an agent run. */
    async runWorkflow(id: string): Promise<{ response: RunResponse; approvalId?: string } | null> {
      const wf = state.workflows.find((w) => w.id === id);
      if (!wf) return null;
      if (!can(state.role, "configure")) { deny("Only Operations Admin can run workflows."); return null; }
      if (!wf.enabled) { deny(`${wf.name} is switched off. Turn it on first.`); return null; }
      try {
        const c = context();
        const response = await call("/api/workflows/execute", { workflowId: id, ...c, settings: { ...c.settings, confidenceThreshold: wf.threshold } });
        const approvalId = absorb(response, `${wf.id} ${wf.name}`, "U-NJ");
        set((s) => ({ workflows: s.workflows.map((w) => (w.id === id ? { ...w, lastRun: { at: isoNow(), decision: response.safetyVerdict.decision } } : w)) }));
        toast(`${wf.name}: ${DECISION_TEXT[response.safetyVerdict.decision]}`, response.safetyVerdict.decision === "BLOCK" ? "bad" : "good");
        return { response, approvalId };
      } catch (e) { toast(`${wf.name} did not finish. ${e instanceof Error ? e.message : ""}`, "bad"); return null; }
    },
    updateWorkflow(id: string, patch: Partial<Pick<Workflow, "enabled" | "threshold">>) {
      if (!can(state.role, "configure")) return deny("Only Operations Admin can change workflows.");
      set((s) => ({ workflows: s.workflows.map((w) => (w.id === id ? { ...w, ...patch } : w)) }));
      log("WORKFLOW_CHANGED", id, Object.entries(patch).map(([k, v]) => `${k} set to ${v}`).join(", ")); toast(`${id} updated`); return true;
    },
    updateSettings(patch: Partial<Settings>) {
      if (!("maskPii" in patch) && !can(state.role, "configure")) return deny("Only Operations Admin can change settings.");
      set((s) => ({ settings: { ...s.settings, ...patch } }));
      log("SETTINGS_CHANGED", "Settings", Object.entries(patch).map(([k, v]) => `${k} set to ${typeof v === "object" ? JSON.stringify(v) : v}`).join(", ")); toast("Setting saved"); return true;
    },
    /** Applies one signature. Enforces signer identity, separation from the requester, and the reason. */
    sign(itemId: string, signerId: string, vote: "APPROVE" | "REJECT", reason: string): { ok: boolean; error?: string } {
      const item = state.approvals.find((a) => a.id === itemId), signer = personById(signerId);
      const fail = (error: string) => { toast(error, "warn"); return { ok: false, error }; };
      if (!item || item.state !== "PENDING") return fail("This item is already closed.");
      if (!can(state.role, "sign")) return fail("Only Operations Admin can sign. Switch role to continue.");
      if (!signer?.signer) return fail("Choose an engineer who can sign.");
      if (signer.id === item.requesterId) return fail("The requester cannot sign their own order.");
      if (item.signatures.some((x) => x.signerId === signerId)) return fail("This engineer has already signed. The second signature must come from someone else.");
      if (reason.trim().length < 5) return fail("Write a reason of at least 5 characters.");
      const signatures = [...item.signatures, { signerId, vote, reason: reason.trim(), at: isoNow() }];
      const next = vote === "REJECT" ? "REJECTED" : signatures.length >= item.required ? "APPROVED" : "PENDING";
      set((s) => ({ approvals: s.approvals.map((a) => (a.id === itemId ? { ...a, signatures, state: next } : a)) }));
      const v = item.verdict, target = v.requestId ?? item.id;
      log(vote === "REJECT" ? "SIGNATURE_REJECTED" : "SIGNATURE_ADDED", target, `${signatures.length}/${item.required} on "${item.title}". Reason: ${reason.trim()}`, v.decision, signerId);
      if (next === "REJECTED") { setStatus(v.requestId, "REJECTED"); toast(`${item.title}: rejected`, "bad"); }
      else if (next === "APPROVED") { setStatus(v.requestId, "CLEARED"); execute(item, v); toast(`${item.title}: signed ${signatures.length}/${item.required}`, "good"); }
      else toast(`Signature 1 of 2 recorded. A different engineer must sign next.`);
      return { ok: true };
    },
    closeBreaker(id: string) {
      if (!can(state.role, "sign")) return deny("Only Operations Admin can restore a feeder.");
      set((s) => ({ openBreakers: s.openBreakers.filter((b) => b !== id) })); log("BREAKER_RESTORED", id, `${id} closed. Supply restored.`); toast(`${id} closed`, "good"); return true;
    },
    addKbDoc(d: NewKbDoc): KbDoc | null {
      if (!can(state.role, "knowledge")) { deny("Auditor access is read-only."); return null; }
      const n = state.kbDocs.filter((x) => x.userAdded).length + 1;
      let id = `KB-USR-${String(n).padStart(2, "0")}`;
      if (state.kbDocs.some((x) => x.id === id)) id = uid("KB-USR");
      const parts = d.body.split(/\n+/).map((t) => t.trim()).filter(Boolean);
      const doc: KbDoc = { id, title: d.title.trim(), tags: d.tags, version: "1.0", owner: state.role, effective: isoNow().slice(0, 10), clauses: parts.map((text, i) => ({ no: `U${n}.${i + 1}`, text })), policy: d.policy, userAdded: true };
      set((s) => ({ kbDocs: [doc, ...s.kbDocs] }));
      const bad = scanInjection(`${doc.title}\n${d.body}`);
      log("KB_DOC_ADDED", id, `${doc.title}.${d.policy ? ` Carries limits: ${JSON.stringify(d.policy)}.` : ""}${bad.length ? " Contains untrusted instructions; runs will exclude it." : ""}`, bad.length ? "BLOCK" : "INFO");
      toast(bad.length ? `${id} saved, but runs will exclude it: ${bad.join(", ").toLowerCase()}` : `${id} added. The next run can cite it.`, bad.length ? "warn" : "good");
      return doc;
    },
    removeKbDoc(id: string) {
      if (!can(state.role, "knowledge")) return deny("Auditor access is read-only.");
      set((s) => ({ kbDocs: s.kbDocs.filter((d) => d.id !== id) })); log("KB_DOC_REMOVED", id, `${id} removed from the knowledge base.`); toast(`${id} removed`); return true;
    },
    addMemory(text: string, tags: string[] = [], pinned = false) {
      if (!can(state.role, "knowledge")) return deny("Auditor access is read-only.");
      const id = uid("MEM"); set((s) => ({ memory: [{ id, text: text.trim(), tags, pinned, createdAt: isoNow() }, ...s.memory] })); log("MEMORY_ADDED", id, text.trim()); toast("Memory saved", "good"); return true;
    },
    updateMemory(id: string, patch: Partial<Pick<MemoryEntry, "text" | "pinned">>) {
      if (!can(state.role, "knowledge")) return deny("Auditor access is read-only.");
      set((s) => ({ memory: s.memory.map((m) => (m.id === id ? { ...m, ...patch, policy: patch.text && patch.text !== m.text ? undefined : m.policy } : m)) }));
      log("MEMORY_CHANGED", id, patch.pinned === undefined ? "Text edited." : patch.pinned ? "Pinned. It now enters every run." : "Unpinned."); toast(patch.pinned === undefined ? "Memory updated" : patch.pinned ? `${id} pinned` : `${id} unpinned`); return true;
    },
    deleteMemory(id: string) {
      if (!can(state.role, "knowledge")) return deny("Auditor access is read-only.");
      set((s) => ({ memory: s.memory.filter((m) => m.id !== id) })); log("MEMORY_DELETED", id, `${id} deleted.`); toast(`${id} deleted`); return true;
    },
    clearSession() { set({ session: [] }); log("SESSION_CLEARED", "Session memory", "Working session memory cleared."); toast("Session memory cleared"); },
    /** Returns everything this browser holds, and logs the export. */
    exportData(): string {
      log("DATA_EXPORTED", "My data", "Full JSON export downloaded."); toast("Export ready", "good");
      return JSON.stringify({ exportedAt: isoNow(), ...state }, null, 2);
    },
    /** Right to delete: removes everything personal or user-written. The redacted audit chain stays and still verifies. */
    purge() {
      if (!can(state.role, "knowledge")) return deny("Auditor access is read-only.");
      const n = state.requests.length + state.memory.length + state.session.length + state.approvals.length + state.kbDocs.filter((d) => d.userAdded).length;
      set((s) => ({ requests: [], memory: [], session: [], approvals: [], notices: [], lastRun: null, bids: s.bids.map((b) => ({ ...b, vendorNote: "" })), kbDocs: s.kbDocs.filter((d) => !d.userAdded) }));
      log("DATA_PURGED", "My data", `${n} records deleted. Audit entries hold redacted text only, so the chain is unchanged.`); toast(`${n} records deleted`, "good"); return true;
    },
    reset() { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } set(initialState()); toast("Demo data reset", "good"); },
  };

  function execute(item: ApprovalItem, v: SafetyVerdict) {
    const target = v.requestId ?? item.id;
    if (v.kind === "SHED" || v.kind === "ISOLATION") {
      const ids = (v.feeders ?? []).map((f) => f.breakerId);
      set((s) => ({ openBreakers: [...new Set([...s.openBreakers, ...ids])] }));
      log("BREAKERS_OPENED", target, `${ids.join(", ")} opened on ${item.required === 2 ? "two signatures" : "one signature"}.`, v.decision, "system");
      if (v.noticeRequired && v.stationId) {
        const at = isoNow(), due = new Date(Date.now() + 6 * 3600e3 + 30 * 60e3).toISOString().slice(0, 19) + "+06:00";
        const q = v.quantities, st = stationById(v.stationId)!;
        const body = `Turag Valley Power notifies the regulator of a load shed at ${st.name} 132/33 kV station.\nStart: ${fmtTs(at)}. Expected duration: ${v.hours} h.\nFeeders: ${v.feeders!.map((f) => `${f.id} (${f.name})`).join(", ")}.\nLoad shed: ${q.shedMW.toFixed(1)} MW. Customers affected: ${q.customers.toLocaleString("en-US")}.\nEnergy not served: ${q.ensMWh.toFixed(1)} MWh. Exposure at the simulated tariff: BDT ${Math.round(q.exposureBDT).toLocaleString("en-US")}.\nRestoration order: ${(v.restoration ?? []).join(", ")}.`;
        set((s) => ({ notices: [{ id: uid("NTC"), stationId: v.stationId!, startedAt: at, dueAt: due, body }, ...s.notices] }));
        log("NOTICE_DRAFTED", target, `Regulator notice drafted. Due ${fmtTs(due)}.`, "INFO", "agent:guardian");
      }
    } else if (v.kind === "CLEARANCE") log("PERMIT_ISSUED", target, `Permit issued for ${v.assetIds.join(", ")}.`, v.decision, "system");
    else log("REVIEW_CLOSED", target, `${item.title} accepted after review.`, v.decision, "system");
  }

  return {
    initial, get: () => state, subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; }, actions,
    hydrate() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) { const s = JSON.parse(raw) as Partial<State>; if (Array.isArray(s.audit) && Array.isArray(s.kbDocs)) { state = { ...initial, ...s }; subs.forEach((f) => f()); } }
      } catch { /* unreadable storage: keep the seed */ }
    },
  };
}

export const DECISION_TEXT = { AUTO_CLEAR: "Auto-cleared", HITL_SINGLE: "Needs one signature", HITL_DUAL: "Needs two signatures", BLOCK: "Blocked" } as const;

type StoreApi = ReturnType<typeof createStore>;
const Ctx = createContext<StoreApi | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createStore);
  useEffect(() => store.hydrate(), [store]);
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
/** `const { state, run, sign, mask, ... } = useStore()` */
export function useStore() {
  const store = useContext(Ctx);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  const state = useSyncExternalStore(store.subscribe, store.get, () => store.initial);
  const mask = (s: string) => (state.settings.maskPii ? redact(s).text : s);
  return { state, getState: store.get, mask, ...store.actions };
}

/** Live figures behind the four outcomes. Targets are demo targets. */
export function selectKpis(s: State) {
  const orders = s.approvals.filter((a) => a.required === 2 && a.state === "APPROVED");
  const dual = orders.filter((a) => new Set(a.signatures.map((x) => x.signerId)).size === 2).length;
  const runs = s.audit.filter((a) => ["RUN_EVALUATED", "INJECTION_BLOCKED", "LOG_QUARANTINED"].includes(a.action));
  return {
    runs: runs.length, blocked: runs.filter((a) => a.decision === "BLOCK").length, cleared: runs.filter((a) => a.decision === "AUTO_CLEAR").length, reviewed: runs.filter((a) => a.decision.startsWith("HITL")).length,
    pending: s.approvals.filter((a) => a.state === "PENDING").length, dualOrders: orders.length, dualPct: orders.length ? (dual / orders.length) * 100 : 100,
    openBreakers: s.openBreakers.length, notices: s.notices.length, piiRedactions: s.audit.filter((a) => a.action === "PII_REDACTED").length,
  };
}
export const DEMO_TARGETS = [
  { label: "Clearance decision", before: "38 min", target: "4 min" }, { label: "Critical orders dual-signed", before: "no baseline", target: "100%" },
  { label: "Regulator notice", before: "no baseline", target: "30 min" }, { label: "Unredacted PII in model calls", before: "no baseline", target: "0" },
];
export { SCENARIO_NOW };
