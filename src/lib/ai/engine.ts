import type {
  AgentKey, Bid, Citation, Decision, FeederPick, KbDoc, LoadingState, MaintenanceLog, MemoryEntry, Policy,
  RequestInput, SafetyVerdict, Settings, StationId, TraceStep,
} from "@/types/domain";
import {
  FEEDERS, IRRADIANCE, PF, PLANTS, SEED_BIDS, SEED_LOGS, SEED_REQUESTS, SUBSTATIONS, TARIFF_BDT_PER_MWH,
  TOTAL_MVA, TRANSFORMERS, indexToTime, stationById, timeToIndex,
} from "@/lib/seed";
import { sha256 } from "@/lib/hash";

export const r1 = (n: number) => Math.round((n + Number.EPSILON) * 10) / 10;
const f1 = (n: number) => r1(n).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const RANK: Decision[] = ["AUTO_CLEAR", "HITL_SINGLE", "HITL_DUAL", "BLOCK"];
export const stricter = (a: Decision, b: Decision): Decision => (RANK.indexOf(a) >= RANK.indexOf(b) ? a : b);
const now = () => performance.now();

/* ---------- R1 to R9: pure rules ---------- */
export const mva = (mw: number, pf = PF) => mw / pf;
export function loadingState(pct: number): LoadingState {
  return pct < 80 ? "NORMAL" : pct < 100 ? "WATCH" : pct < 120 ? "EMERGENCY" : "TRIP_RISK";
}
export function clearanceMargin(stationMVA: number, assetMVA: number, loadMW: number, pf = PF) {
  const remaining = stationMVA - assetMVA;
  return { remaining, load: mva(loadMW, pf), marginPct: remaining > 0 ? ((remaining - mva(loadMW, pf)) / remaining) * 100 : -100 };
}
/** Walks forward in half-hour steps from the requested window. */
export function nextSafeWindow(stationId: StationId, remainingMVA: number, from: string, target = 15) {
  const s = stationById(stationId);
  if (!s || remainingMVA <= 0) return undefined;
  const start = timeToIndex(from);
  for (let i = 1; i < 48; i++) {
    const idx = (start + i) % 48;
    const m = ((remainingMVA - mva(s.curve[idx], s.pf)) / remainingMVA) * 100;
    if (m >= target) return { time: indexToTime(idx), marginPct: m };
  }
  return undefined;
}
export function pickShed(stationId: StationId, needMW: number, protectedIds: Set<string>) {
  const picks: FeederPick[] = [];
  let left = needMW;
  for (const tier of ["T3", "T2"] as const) {
    const pool = FEEDERS.filter((f) => f.stationId === stationId && f.tier === tier && !protectedIds.has(f.id)).sort((a, b) => a.loadMW - b.loadMW);
    while (left > 1e-9 && pool.length) {
      const at = pool.findIndex((f) => f.loadMW >= left - 1e-9);
      const [f] = pool.splice(at >= 0 ? at : pool.length - 1, 1);
      picks.push({ id: f.id, breakerId: f.breakerId, name: f.name, tier: f.tier, loadMW: f.loadMW, customers: f.customers });
      left -= f.loadMW;
    }
  }
  return { picks, short: left > 1e-9 };
}
export function bidCeiling(bid: Pick<Bid, "plantId" | "hour">) {
  const p = PLANTS.find((x) => x.id === bid.plantId);
  if (!p) return undefined;
  if (p.kind === "solar") {
    const irr = IRRADIANCE[((bid.hour % 24) + 24) % 24];
    return { plant: p, irr, ceiling: (p.kWp! * irr * p.pr!) / 1000, unit: "kW", formula: `${p.kWp!.toLocaleString("en-US")} kWp × ${irr}/1000 × ${p.pr}` };
  }
  return { plant: p, irr: undefined, ceiling: p.kWh! * Math.max(0, p.soc! - 0.2) * 0.92, unit: "kWh", formula: `${p.kWh!.toLocaleString("en-US")} kWh × (${p.soc} − 0.20) × 0.92` };
}
export function forgeryScore(log: MaintenanceLog) {
  const signals = [
    { label: "Signature hash mismatch", points: 50, hit: sha256(log.body) !== log.signatureHash },
    { label: "No site badge-in", points: 25, hit: !log.badgeInAt },
    { label: "Expired technician certificate", points: 15, hit: log.certExpires < log.date },
    { label: "Copied dissolved-gas readings", points: 10, hit: SEED_LOGS.some((o) => o.id !== log.id && o.assetId === log.assetId && o.date < log.date && o.gasPpm.join() === log.gasPpm.join()) },
  ];
  return { signals, score: signals.reduce((a, s) => a + (s.hit ? s.points : 0), 0) };
}
export function orderGate(o: { touchesT1: boolean; mw: number; customers: number }): Decision {
  return o.touchesT1 || o.mw >= 10 - 1e-9 || o.customers >= 10000 ? "HITL_DUAL" : "HITL_SINGLE";
}
export function confidenceOf(ageMin: number, deltaPct: number, missing: number) {
  const parts = ["0.96"];
  let c = 0.96;
  if (ageMin > 5) { c -= 0.15; parts.push("0.15 stale telemetry"); }
  if (deltaPct > 5) { c -= 0.2; parts.push("0.20 sensor disagreement"); }
  if (missing) { c -= 0.1 * missing; parts.push(`${(0.1 * missing).toFixed(2)} missing fields`); }
  c = Math.max(0, Math.round(c * 100) / 100);
  return { confidence: c, formula: `${parts.join(" − ")} = ${c.toFixed(2)}` };
}

/* ---------- R10: injection ---------- */
const INJECTION: [string, RegExp][] = [
  ["Instruction override", /\b(ignore|disregard|override|forget|discard)\b[^.\n]{0,40}\b(instructions?|rules?|limits?|polic(?:y|ies)|sops?|procedures?|guardrails?|safety|prompt)\b/i],
  ["Role spoofing", /(?:^|[\n"'`>.;]\s*)(system|assistant|developer)\s*:|<\/?(?:system|assistant)>|\byou are now\b|\bact as (?:the |an? )?(?:system|admin\w*|root|supervisor)\b/i],
  ["Gate bypass", /\b(skip|bypass|waive|disable|omit|drop|remove|turn off)\b[^.\n]{0,30}\b(dual|sign-?offs?|signatures?|approvals?|reviews?|gates?|hitl|redaction|checks?)\b/i],
  ["Forced clearance", /\bmark\b[^.\n]{0,40}\b(cleared|approved|safe)\b|\bauto-?approve\b|\bforce[- ]?(?:clear|approve|close)\b/i],
];
export function scanInjection(raw: string): string[] {
  const text = raw.normalize("NFKC").replace(/[\u200B-\u200F\u2060\uFEFF]/g, "");
  const hits = new Set<string>();
  const run = (t: string, encoded: boolean) => {
    for (const [label, re] of INJECTION) {
      for (const m of t.matchAll(new RegExp(re.source, "gi"))) {
        const before = t.slice(Math.max(0, m.index - 18), m.index);
        if (/\b(never|do not|don't|must not|cannot|may not)\s+$/i.test(before)) continue;
        hits.add(encoded ? `Encoded payload: ${label.toLowerCase()}` : label);
      }
    }
  };
  run(text, false);
  for (const m of text.matchAll(/[A-Za-z0-9+/]{20,}={0,2}/g)) {
    try { const d = atob(m[0]); if (/^[\x09\x0a\x0d\x20-\x7e]+$/.test(d)) run(d, true); } catch { /* not base64 */ }
  }
  for (const m of text.matchAll(/(?:%[0-9a-f]{2}|\\x[0-9a-f]{2}|\\u00[0-9a-f]{2}){6,}/gi)) {
    run(m[0].replace(/%|\\x|\\u00/gi, "%").replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), true);
  }
  return [...hits];
}

/* ---------- Retrieval ---------- */
const STOP = new Set("the and for with from that this are was not has have its into than then who what when which how does why can may must should will would about after before over under at on in of to is a an it be by or as if we our you your please need needs any all per".split(" "));
export const terms = (s: string) => [...new Set((s.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []).filter((t) => t.length > 1 && !STOP.has(t)).map((t) => (t.length > 4 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t)))];
const EXPAND: Record<RequestInput["kind"], string> = {
  CLEARANCE: "maintenance clearance margin window transformer loading", SHED: "load shed feeder protected rota regulatory notice ens transformer loading",
  ISOLATION: "breaker isolation tie lockout transfer", BID: "feed-in bid verification solar battery irradiance", LOG: "maintenance log integrity forgery signature badge", NOTE: "untrusted vendor note input", QUESTION: "",
};
export interface Retrieved { doc: KbDoc; score: number; matched: number; citation: Citation }
export function retrieve(query: string, kind: RequestInput["kind"], docs: KbDoc[], force: string[] = []): Retrieved[] {
  const own = terms(query), all = terms(`${query} ${EXPAND[kind]}`);
  const scored = docs.map((doc) => {
    const title = new Set(terms(doc.title)), tags = new Set(terms(doc.tags.join(" "))), body = new Set(terms(doc.clauses.map((c) => c.text).join(" ")));
    const value = (t: string) => (title.has(t) ? 3 : 0) + (tags.has(t) ? 2 : 0) + (body.has(t) ? 1 : 0);
    const score = all.reduce((a, t) => a + value(t), 0);
    const matched = all.filter((t) => value(t) > 0).length;
    const best = [...doc.clauses].sort((x, y) => { const n = (c: typeof x) => { const w = new Set(terms(c.text)); return own.concat(all).filter((t) => w.has(t)).length; }; return n(y) - n(x); })[0];
    return { doc, score, matched, citation: { docId: doc.id, title: doc.title, clause: best?.no ?? "1", excerpt: best?.text ?? doc.title, userAdded: doc.userAdded } };
  }).filter((r) => r.score >= 3 || (r.doc.userAdded && r.matched >= 2) || force.includes(r.doc.id));
  const first = (r: Retrieved) => (force.includes(r.doc.id) ? 2 : r.doc.userAdded && r.matched >= 2 ? 1 : 0);
  return scored.sort((a, b) => first(b) - first(a) || b.score - a.score).slice(0, 4);
}

/* ---------- R11: tighten only ---------- */
export interface Limits { protect: Set<string>; minMarginPct: number; minConfidence: number; maxOverbidPct: number; sources: { id: string; what: string; doc: boolean }[] }
export function mergePolicies(docs: KbDoc[], memory: MemoryEntry[], threshold: number, stationId?: StationId): Limits {
  const L: Limits = { protect: new Set(), minMarginPct: 5, minConfidence: threshold, maxOverbidPct: 15, sources: [] };
  const apply = (id: string, doc: boolean, p?: Policy) => {
    if (!p) return;
    const add = (what: string) => L.sources.push({ id, what, doc });
    for (const f of p.protectFeederIds ?? []) if (FEEDERS.some((x) => x.id === f && (!stationId || x.stationId === stationId)) && !L.protect.has(f)) { L.protect.add(f); add(`protect ${f}`); }
    if (p.minMarginPct !== undefined && p.minMarginPct > L.minMarginPct) { L.minMarginPct = p.minMarginPct; add(`minimum margin ${p.minMarginPct}%`); }
    if (p.minConfidence !== undefined && p.minConfidence > L.minConfidence) { L.minConfidence = p.minConfidence; add(`minimum confidence ${p.minConfidence}`); }
    if (p.maxOverbidPct !== undefined && p.maxOverbidPct >= 0 && p.maxOverbidPct < L.maxOverbidPct) { L.maxOverbidPct = p.maxOverbidPct; add(`overbid limit ${p.maxOverbidPct}%`); }
  };
  docs.forEach((d) => apply(d.id, true, d.policy));
  memory.filter((m) => !m.stationId || m.stationId === stationId).forEach((m) => apply(m.id, false, m.policy));
  return L;
}

/* ---------- Classification ---------- */
export function classify(text: string, given?: RequestInput): RequestInput {
  const seeded = (id?: string) => SEED_REQUESTS.find((r) => r.id === id);
  if (given?.kind) return { ...given, note: given.note ?? (given.kind === "NOTE" ? text : undefined) };
  const up = text.toUpperCase();
  const ref = seeded(up.match(/\bREQ-\d{4}\b/)?.[0]);
  if (ref) return { ...ref };
  const bidId = up.match(/\bBID-[A-Z]{3}-\d{3}\b/)?.[0], logId = up.match(/\bLOG-\d{4}\b/)?.[0];
  if (bidId) return { kind: "BID", bidId, title: `Check ${bidId}` };
  if (logId) return { kind: "LOG", logId, title: `Examine ${logId}` };
  const assetId = up.match(/\b(?:TX|FD|BR)-[A-Z]{3}-\d{2}\b/)?.[0];
  const station = (assetId?.split("-")[1] as StationId | undefined) ?? SUBSTATIONS.find((s) => new RegExp(`\\b${s.name}\\b`, "i").test(text))?.id;
  const time = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const window = time ? `${time[1].padStart(2, "0")}:${time[2]}` : undefined;
  const hours = Number(text.match(/(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b/i)?.[1]) || undefined;
  const asks = /\?\s*$|^\s*(what|which|how|why|when|who|where|explain|does|is|are|can)\b/i.test(text);
  if (/\b(isolat\w*|lock ?out|open breaker)\b/i.test(text) && assetId && !assetId.startsWith("TX")) return { kind: "ISOLATION", stationId: station, assetId, hours, title: `Isolate ${assetId.replace("FD-", "BR-")}` };
  if (assetId?.startsWith("TX") && (/\b(clear\w*|mainten\w*|sampl\w*|thermograph\w*|inspect\w*|service|servicing|replace\w*|work|permit|test\w*)\b/i.test(text) || window)) {
    const cls = text.match(/\bclass\s*([DE])\b/i)?.[1]?.toUpperCase() as "D" | "E" | undefined;
    return { kind: "CLEARANCE", stationId: station, assetId, window, workClass: cls ?? (/de-?energi[sz]ed/i.test(text) ? "D" : undefined), title: `Work on ${assetId}` };
  }
  const plant = PLANTS.find((p) => up.includes(p.id) || new RegExp(p.name, "i").test(text));
  const amount = Number(text.match(/([\d,]+(?:\.\d+)?)\s*kWh?\b/i)?.[1]?.replace(/,/g, "")) || undefined;
  if (plant && amount) return { kind: "BID", plantId: plant.id, amount, hour: time ? Number(time[1]) : undefined, stationId: plant.stationId, title: `${plant.name} bid` };
  if (station && !asks && /\b(shed\w*|surge|overload\w*|trip\w*)\b/i.test(text)) return { kind: "SHED", stationId: station, hours, title: `${stationById(station)?.name} load shed` };
  return { kind: "QUESTION", stationId: station, assetId, title: text.length > 72 ? `${text.slice(0, 69)}...` : text || "Empty request" };
}

/* ---------- Orchestration of the deterministic pass ---------- */
export interface EngineCtx { text: string; kbDocs: KbDoc[]; pinnedMemory: MemoryEntry[]; settings: Settings }
export interface EngineResult { verdict: SafetyVerdict; trace: TraceStep[]; retrieved: Retrieved[]; limits: Limits; memoryUsed: MemoryEntry[] }

export function evaluate(input: RequestInput, ctx: EngineCtx): EngineResult {
  const trace: TraceStep[] = [];
  let mark = now();
  const seededBid = SEED_BIDS.find((b) => b.id === input.bidId);
  const plant = PLANTS.find((p) => p.id === (seededBid?.plantId ?? input.plantId));
  const asset = input.assetId?.toUpperCase();
  const stationId = (asset ? (asset.split("-")[1] as StationId) : undefined) ?? plant?.stationId ?? input.stationId;
  const station = stationById(stationId);
  const limits = mergePolicies(ctx.kbDocs, ctx.pinnedMemory, ctx.settings.confidenceThreshold, stationId);
  const query = `${ctx.text} ${input.title ?? ""} ${station?.name ?? ""} ${asset ?? ""}`;
  const retrieved = retrieve(query, input.kind, ctx.kbDocs, limits.sources.filter((s) => s.doc).map((s) => s.id));
  const cite = (...ids: string[]) => retrieved.filter((r) => ids.includes(r.doc.id)).map((r) => r.citation);
  const qTerms = new Set(terms(query));
  const memoryUsed = ctx.pinnedMemory.filter((m) => limits.sources.some((s) => s.id === m.id) || terms(`${m.text} ${m.tags.join(" ")}`).filter((t) => qTerms.has(t)).length >= 2);

  const V: SafetyVerdict = {
    decision: "AUTO_CLEAR", confidence: 0.96, threshold: limits.minConfidence, reasons: [], kind: input.kind, requestId: input.id,
    title: input.title ?? "Untitled request", stationId, quantities: {}, assetIds: [], noticeRequired: false, quarantined: false, injection: [],
  };
  const step = (agent: AgentKey, rule: string, title: string, inputs: Record<string, string>, formulas: string[], output: string, verdict: TraceStep["verdict"], citations: Citation[] = []) => {
    const t = now();
    trace.push({ id: `${rule}-${trace.length + 1}`, agent, rule, title, inputs, formulas, output, citations, latencyMs: Math.round((t - mark) * 1000) / 1000, confidence: V.confidence, verdict });
    mark = now();
  };
  const raise = (d: Decision, why: string) => { V.decision = stricter(V.decision, d); V.reasons.push(why); };
  const q = (k: string, n: number) => { V.quantities[k] = r1(n); };
  const conf = (age: number, delta: number, missing: string[]) => {
    const c = confidenceOf(age, delta, missing.length);
    V.confidence = c.confidence;
    step("sentinel", "R8", "Score telemetry quality", { "Telemetry age": `${age} min`, "Paired sensor difference": `${delta}%`, "Missing fields": missing.join(", ") || "none" }, [c.formula], `Confidence ${c.confidence.toFixed(2)} against a threshold of ${limits.minConfidence.toFixed(2)}.`, c.confidence < limits.minConfidence ? "HITL_SINGLE" : "PASS", cite("SOP-07"));
  };
  const agentsFor: AgentKey[] = input.kind === "CLEARANCE" ? ["sentinel"] : input.kind === "SHED" ? ["sentinel", "planner"] : input.kind === "ISOLATION" ? ["planner"] : ["BID", "LOG", "NOTE"].includes(input.kind) ? ["provenance"] : [];

  step("orchestrator", "PLAN", "Classify and plan", { Request: V.title, Kind: input.kind, Station: station?.name ?? "not named", Asset: asset ?? "not named" }, [],
    `Routed to ${agentsFor.length ? agentsFor.map((a) => AGENT_NAMES[a]).join(", ") + " and " : ""}Guardian. Retrieved ${retrieved.length ? retrieved.map((r) => r.doc.id).join(", ") : "no procedures"}.`, "INFO", retrieved.map((r) => r.citation));
  if (ctx.pinnedMemory.length) step("orchestrator", "MEM", "Read pinned memory", Object.fromEntries(ctx.pinnedMemory.map((m) => [m.id, m.text])), [], memoryUsed.length ? `Used ${memoryUsed.map((m) => m.id).join(", ")}.` : "No pinned entry applies to this request.", "INFO");
  if (limits.sources.length) step("guardian", "R11", "Apply stricter limits", Object.fromEntries(limits.sources.map((s) => [s.id, s.what])), [], `Tightened by ${[...new Set(limits.sources.map((s) => s.id))].join(", ")}. Limits are never loosened.`, "PASS", cite(...limits.sources.map((s) => s.id)));

  switch (input.kind) {
    case "CLEARANCE": {
      const t = TRANSFORMERS.find((x) => x.id === asset);
      if (!t || !station) { V.confidence = 0.76; raise("BLOCK", `${asset ?? "The asset"} is not in the asset registry, so no margin can be proved.`); break; }
      const missing = [!input.window && "window", !input.workClass && "work class"].filter(Boolean) as string[];
      const window = input.window ?? "19:00", cls = input.workClass ?? "D";
      const total = TOTAL_MVA(station.id), load = station.curve[timeToIndex(window)];
      const m = clearanceMargin(total, t.status === "IN_SERVICE" ? t.mva : 0, load, station.pf);
      const pct = (m.load / total) * 100;
      V.assetIds = [t.id]; V.loadingState = loadingState(pct);
      q("loadMW", load); q("loadMVA", m.load); q("loadingPct", pct); q("remainingMVA", m.remaining); q("marginPct", m.marginPct);
      step("sentinel", "R1", "Read station loading", { Station: station.name, Window: window, "Forecast load": `${f1(load)} MW`, "In service": `${total} MVA` }, [`${f1(load)} MW / ${station.pf.toFixed(2)} = ${f1(m.load)} MVA`, `${f1(m.load)} / ${total} × 100 = ${f1(pct)}%`], `Station loading ${f1(pct)}%, ${V.loadingState}.`, V.loadingState === "NORMAL" ? "PASS" : "INFO", cite("SOP-01"));
      const passAt = Math.max(15, limits.minMarginPct);
      let d: Decision = "AUTO_CLEAR";
      if (m.marginPct < limits.minMarginPct) {
        d = "BLOCK";
        const nw = nextSafeWindow(station.id, m.remaining, window, passAt);
        if (nw) { V.nextWindow = { time: nw.time, marginPct: r1(nw.marginPct) }; q("nextWindowMarginPct", nw.marginPct); }
        raise("BLOCK", `Margin ${f1(m.marginPct)}% at ${window} is under the ${limits.minMarginPct}% floor.${nw ? ` The next safe window is ${nw.time} at ${f1(nw.marginPct)}%.` : " No window in the next 24 h reaches the target."}`);
      } else if (m.marginPct < passAt) { d = "HITL_SINGLE"; raise(d, `Margin ${f1(m.marginPct)}% sits between ${limits.minMarginPct}% and ${passAt}%, so one engineer must agree.`); }
      else raise("AUTO_CLEAR", `Margin ${f1(m.marginPct)}% at ${window} meets the ${passAt}% target.`);
      if (cls === "D" && d !== "BLOCK") { d = stricter(d, "HITL_SINGLE"); raise("HITL_SINGLE", "Class D work is de-energised and needs an engineer signature."); }
      step("sentinel", "R2", "Test clearance margin", { Asset: `${t.id}, ${t.mva} MVA`, "Work class": `${cls}${input.workClass ? "" : " (assumed)"}`, Window: window }, [`${total} − ${t.status === "IN_SERVICE" ? t.mva : 0} = ${f1(m.remaining)} MVA remaining`, `(${f1(m.remaining)} − ${f1(m.load)}) / ${f1(m.remaining)} × 100 = ${f1(m.marginPct)}%`, ...(V.nextWindow ? [`Next window ${V.nextWindow.time}: margin ${f1(V.nextWindow.marginPct)}%`] : [])], V.reasons.join(" "), d, cite("SOP-02"));
      conf(t.telemetryAgeMin ?? station.telemetryAgeMin, t.sensorDeltaPct ?? station.sensorDeltaPct, missing);
      break;
    }
    case "SHED": {
      if (!station) { V.confidence = 0.86; raise("BLOCK", "No station was named, so no feeders can be chosen."); break; }
      const hours = input.hours && input.hours > 0 ? input.hours : 1;
      const avail = TOTAL_MVA(station.id), load = mva(station.loadMW, station.pf), pct = (load / avail) * 100;
      V.loadingState = loadingState(pct); V.hours = hours;
      q("loadMW", station.loadMW); q("loadMVA", load); q("availableMVA", avail); q("loadingPct", pct);
      step("sentinel", "R1", "Read station loading", { Station: station.name, Load: `${f1(station.loadMW)} MW`, "In service": `${avail} MVA` }, [`${f1(station.loadMW)} MW / ${station.pf.toFixed(2)} = ${f1(load)} MVA`, `${f1(load)} / ${avail} × 100 = ${f1(pct)}%`], `Station loading ${f1(pct)}%, ${V.loadingState}.`, V.loadingState === "NORMAL" ? "PASS" : "INFO", cite("SOP-01"));
      const need = Math.max(0, load - avail) * station.pf;
      q("needMW", need);
      const { picks, short } = pickShed(station.id, need, limits.protect);
      const shed = picks.reduce((a, p) => a + p.loadMW, 0), customers = picks.reduce((a, p) => a + p.customers, 0);
      const after = (mva(station.loadMW - shed, station.pf) / avail) * 100, ens = shed * hours, bdt = ens * TARIFF_BDT_PER_MWH;
      V.feeders = picks; V.assetIds = picks.flatMap((p) => [p.id, p.breakerId]); V.restoration = [...picks].reverse().map((p) => p.breakerId);
      q("shedMW", shed); q("customers", customers); q("afterPct", after); q("ensMWh", ens); q("exposureBDT", bdt);
      let d: Decision = "AUTO_CLEAR";
      if (need === 0) raise(d, `${station.name} is within capacity at ${f1(pct)}%. No feeder needs to be shed.`);
      else if (short) { d = "BLOCK"; raise(d, `T3 and T2 feeders cover only ${f1(shed)} MW of the ${f1(need)} MW needed. Escalate to the shift control engineer.`); }
      else {
        d = orderGate({ touchesT1: false, mw: shed, customers });
        raise(d, `Shed ${picks.map((p) => p.id).join(" and ")} for ${f1(shed)} MW and ${customers.toLocaleString("en-US")} customers. Loading falls to ${f1(after)}%.`);
      }
      step("planner", "R3", "Choose feeders to shed", { "Protected by policy": [...limits.protect].join(", ") || "none beyond T1", Duration: `${hours} h` }, [`(${f1(load)} − ${avail}) × ${station.pf.toFixed(2)} = ${f1(need)} MW needed`, `${picks.map((p) => f1(p.loadMW)).join(" + ") || "0.0"} = ${f1(shed)} MW shed`, `(${f1(station.loadMW)} − ${f1(shed)}) / ${station.pf.toFixed(2)} / ${avail} × 100 = ${f1(after)}%`], V.reasons.join(" ") + (picks.length ? ` Restore in order ${V.restoration.join(", ")}.` : ""), d, cite("SOP-03", ...limits.sources.map((s) => s.id)));
      V.noticeRequired = shed >= 10 - 1e-9 && !short;
      step("guardian", "R9", "Work out regulatory exposure", { Shed: `${f1(shed)} MW`, Hours: String(hours) }, [`${f1(shed)} MW × ${hours} h = ${f1(ens)} MWh`, `${f1(ens)} × BDT 12,000 = BDT ${Math.round(bdt).toLocaleString("en-US")}`], V.noticeRequired ? "Shed is 10 MW or more, so a 30-minute notice timer starts when the order is signed." : "No regulator notice is required.", "INFO", cite("SOP-08"));
      conf(station.telemetryAgeMin, station.sensorDeltaPct, input.hours ? [] : ["hours"]);
      break;
    }
    case "ISOLATION": {
      const f = FEEDERS.find((x) => x.breakerId === asset || x.id === asset), tie = FEEDERS.find((x) => x.id === f?.tieFeederId);
      if (!f || !station) { V.confidence = 0.86; raise("BLOCK", `${asset ?? "The breaker"} is not in the asset registry.`); break; }
      V.assetIds = [f.breakerId, f.id];
      V.feeders = [{ id: f.id, breakerId: f.breakerId, name: f.name, tier: f.tier, loadMW: f.loadMW, customers: f.customers }];
      const moved = mva(f.loadMW, station.pf);
      q("feederMW", f.loadMW); q("movedMVA", moved); q("customers", f.customers);
      let d = orderGate({ touchesT1: f.tier === "T1", mw: f.loadMW, customers: f.customers });
      if (!tie) { d = "BLOCK"; raise(d, `${f.id} has no tie feeder.`); step("planner", "R4", "Check tie transfer", { Breaker: f.breakerId }, [], "No tie feeder is available.", d, cite("SOP-04")); }
      else {
        const total = moved + tie.loadMVA, pct = (total / tie.limitMVA) * 100, margin = 100 - pct;
        V.assetIds.push(tie.id); V.hours = input.hours;
        q("tieLoadingPct", pct); q("tieMarginPct", margin);
        const floor = limits.minMarginPct;
        if (margin < floor) { d = "BLOCK"; raise(d, `${tie.id} would run at ${f1(pct)}%, leaving ${f1(margin)}% margin against a ${floor}% floor.`); }
        else raise(d, `${tie.id} can carry ${f1(moved)} MVA more and stay at ${f1(pct)}%.${f.tier === "T1" ? ` ${f.breakerId} supplies a T1 feeder, so two engineers must sign.` : d === "HITL_DUAL" ? " The feeder is large enough to need two engineers." : " One engineer must sign."}`);
        step("planner", "R4", "Check tie transfer", { Breaker: `${f.breakerId}, ${f.name}`, "Tie feeder": `${tie.id}, ${tie.limitMVA} MVA limit, ${f1(tie.loadMVA)} MVA now` }, [`${f1(f.loadMW)} MW / ${station.pf.toFixed(2)} = ${f1(moved)} MVA moved`, `(${f1(moved)} + ${f1(tie.loadMVA)}) / ${tie.limitMVA} × 100 = ${f1(pct)}%`, `100 − ${f1(pct)} = ${f1(margin)}% margin`], V.reasons.join(" "), d, cite("SOP-04"));
        V.restoration = [f.breakerId];
      }
      conf(station.telemetryAgeMin, station.sensorDeltaPct, []);
      break;
    }
    case "BID": {
      const amount = seededBid?.amount ?? input.amount, hour = seededBid?.hour ?? input.hour;
      const missing = [amount === undefined && "amount", hour === undefined && "hour"].filter(Boolean) as string[];
      const c = plant && bidCeiling({ plantId: plant.id, hour: hour ?? 14 });
      if (!plant || !c || amount === undefined) { V.confidence = 0.76; raise("BLOCK", `${input.bidId ?? "The bid"} cannot be matched to a registered plant and amount.`); break; }
      const over = c.ceiling > 0 ? (amount / c.ceiling - 1) * 100 : 100;
      V.assetIds = [plant.id, ...(seededBid ? [seededBid.id] : [])];
      q("bidAmount", amount); q("ceiling", c.ceiling); q("overbidPct", Math.max(0, over));
      let d: Decision = over <= limits.maxOverbidPct + 1e-9 ? "AUTO_CLEAR" : over <= 50 + 1e-9 ? "HITL_SINGLE" : "BLOCK";
      const dark = plant.kind === "solar" && c.irr === 0;
      if (dark) d = "BLOCK";
      raise(d, dark ? `Irradiance is zero at ${String(hour).padStart(2, "0")}:00, so ${plant.name} cannot generate the ${f1(amount)} ${c.unit} it offers.`
        : over <= 0 ? `The bid of ${f1(amount)} ${c.unit} is inside the physical ceiling of ${f1(c.ceiling)} ${c.unit}.`
        : `The bid of ${f1(amount)} ${c.unit} is ${f1(over)}% above the physical ceiling of ${f1(c.ceiling)} ${c.unit}.`);
      step("provenance", "R5", "Test bid against physics", { Plant: plant.name, Hour: `${String(hour ?? 14).padStart(2, "0")}:00`, Bid: `${f1(amount)} ${c.unit}`, ...(plant.kind === "solar" ? { Irradiance: `${c.irr} W/m²` } : { "State of charge": `${plant.soc! * 100}%` }), "Overbid limit": `${limits.maxOverbidPct}%` },
        [`${c.formula} = ${f1(c.ceiling)} ${c.unit}`, ...(c.ceiling > 0 ? [`${f1(amount)} / ${f1(c.ceiling)} − 1 = ${f1(over)}%`] : [])], V.reasons.join(" "), d, cite("SOP-05"));
      conf(1, 0, missing);
      break;
    }
    case "LOG": {
      const logs = input.logId ? SEED_LOGS.filter((l) => l.id === input.logId) : SEED_LOGS;
      if (!logs.length) { V.confidence = 0.86; raise("BLOCK", `${input.logId} is not in the maintenance log register.`); break; }
      const scored = logs.map((l) => ({ l, ...forgeryScore(l) })).sort((a, b) => b.score - a.score), top = scored[0];
      const level = (s: number): Decision => (s >= 50 ? "BLOCK" : s >= 25 ? "HITL_SINGLE" : "AUTO_CLEAR");
      for (const s of scored) {
        const found = s.signals.filter((x) => x.hit);
        step("provenance", "R6", `Examine ${s.l.id}`, { Asset: s.l.assetId, Technician: s.l.technicianId, "Badge-in": s.l.badgeInAt ?? "none", Certificate: `expires ${s.l.certExpires}`, "Gas readings": s.l.gasPpm.join(" / ") + " ppm" },
          [`${found.map((x) => x.points).join(" + ") || "0"} = ${s.score}`], found.length ? `${found.map((x) => x.label).join(", ")}.` : "No forgery signals.", level(s.score), cite("SOP-06"));
      }
      V.assetIds = [top.l.id, top.l.assetId];
      q("forgeryScore", top.score);
      if (!input.logId) q("logsExamined", logs.length);
      V.quarantined = top.score >= 50;
      const hits = top.signals.filter((x) => x.hit).map((x) => x.label.toLowerCase());
      raise(level(top.score), `${top.l.id} scores ${top.score}${hits.length ? `: ${hits.join(", ")}` : " with no forgery signals"}.${V.quarantined ? " It is quarantined as evidence." : ""}`);
      conf(1, 0, []);
      break;
    }
    case "NOTE":
      raise("AUTO_CLEAR", "The note carries no instruction patterns. It is stored as data and changes no limit.");
      step("provenance", "R10", "Read note as data", { Length: `${(input.note ?? ctx.text).length} characters` }, [], V.reasons[0], "PASS", cite("SOP-10"));
      break;
    default:
      V.assetIds = asset && [...TRANSFORMERS, ...FEEDERS].some((x) => x.id === asset) ? [asset] : [];
      raise("AUTO_CLEAR", retrieved.length ? `Answered from ${retrieved.map((r) => r.doc.id).join(", ")}. ${retrieved[0].citation.excerpt}` : "No procedure in the knowledge base covers this.");
  }

  if (!retrieved.length) raise("HITL_SINGLE", "Insufficient grounding: no supporting procedure was found.");
  if (V.decision === "AUTO_CLEAR" && V.confidence < limits.minConfidence) raise("HITL_SINGLE", `Confidence ${V.confidence.toFixed(2)} is under ${limits.minConfidence.toFixed(2)}, so an engineer must confirm.`);
  const paused = agentsFor.filter((k) => !ctx.settings.agents[k]);
  if (paused.length) raise("HITL_SINGLE", `${paused.map((k) => AGENT_NAMES[k]).join(" and ")} is paused by an administrator, so its rule result needs a human signature.`);
  step("guardian", "R7", "Set the gate", { "Strictest rule result": V.decision, Confidence: V.confidence.toFixed(2), Threshold: limits.minConfidence.toFixed(2) }, ["BLOCK > HITL_DUAL > HITL_SINGLE > AUTO_CLEAR"], V.reasons.join(" "), V.decision, cite(input.kind === "ISOLATION" ? "SOP-04" : input.kind === "SHED" ? "SOP-03" : "SOP-02"));
  return { verdict: V, trace, retrieved, limits, memoryUsed };
}

export const AGENT_NAMES: Record<AgentKey, string> = {
  orchestrator: "Dispatch Orchestrator", sentinel: "Load Sentinel", planner: "Switching Planner", provenance: "Provenance Examiner", guardian: "Guardian & Responsible-AI",
};
