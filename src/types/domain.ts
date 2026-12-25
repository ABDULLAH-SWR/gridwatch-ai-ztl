export type Role = "End User" | "Operations Admin" | "Auditor";
export type Decision = "AUTO_CLEAR" | "HITL_SINGLE" | "HITL_DUAL" | "BLOCK";
export type LoadingState = "NORMAL" | "WATCH" | "EMERGENCY" | "TRIP_RISK";
export type Tier = "T1" | "T2" | "T3";
export type StationId = "TNG" | "MIR" | "UTT" | "SVR" | "GZP";

export interface Person { id: string; name: string; title: string; role: Role; signer: boolean }

export interface Substation {
  id: StationId; name: string; loadMW: number; pf: number;
  telemetryAgeMin: number; sensorDeltaPct: number;
  /** 48 half-hour forecast points in MW, index 0 = 00:00 */
  curve: number[];
}
export interface Transformer { id: string; stationId: StationId; mva: number; status: "IN_SERVICE" | "TRIPPED"; note: string; telemetryAgeMin?: number; sensorDeltaPct?: number }
export interface Feeder {
  id: string; breakerId: string; stationId: StationId; name: string; tier: Tier;
  loadMW: number; customers: number; limitMVA: number; loadMVA: number; tieFeederId?: string;
}
export interface Plant {
  id: string; name: string; kind: "solar" | "battery"; stationId: StationId;
  kWp?: number; pr?: number; kWh?: number; soc?: number;
}
export interface Bid { id: string; plantId: string; hour: number; amount: number; unit: "kW" | "kWh"; vendorNote: string; status: ItemStatus }
export interface MaintenanceLog {
  id: string; assetId: string; date: string; technicianId: string; certExpires: string;
  badgeInAt: string | null; gasPpm: [number, number, number, number]; body: string; signatureHash: string; status: ItemStatus;
}
export type ItemStatus = "OPEN" | "PENDING_REVIEW" | "CLEARED" | "BLOCKED" | "REJECTED" | "QUARANTINED";

export type RequestKind = "CLEARANCE" | "SHED" | "ISOLATION" | "BID" | "LOG" | "NOTE" | "QUESTION";
/** What the caller asks for. Physical readings are never accepted here; the engine joins them from telemetry. */
export interface RequestInput {
  id?: string; kind: RequestKind; title?: string; requesterId?: string;
  stationId?: StationId; assetId?: string; workClass?: "D" | "E";
  /** HH:MM */ window?: string; hours?: number;
  bidId?: string; plantId?: string; amount?: number; hour?: number;
  logId?: string; note?: string;
}
export interface WorkRequest extends RequestInput { id: string; title: string; requesterId: string; status: ItemStatus; createdAt: string }

export interface Policy { protectFeederIds?: string[]; minMarginPct?: number; minConfidence?: number; maxOverbidPct?: number }
export interface KbDoc {
  id: string; title: string; tags: string[]; version: string; owner: string; effective: string;
  clauses: { no: string; text: string }[]; policy?: Policy; userAdded?: boolean;
}
export interface MemoryEntry { id: string; text: string; tags: string[]; pinned: boolean; createdAt: string; stationId?: StationId; policy?: Policy }
export interface Citation { docId: string; title: string; clause: string; excerpt: string; userAdded?: boolean }

export type AgentKey = "orchestrator" | "sentinel" | "planner" | "provenance" | "guardian";
export interface Settings {
  confidenceThreshold: number; maskPii: boolean; agents: Record<AgentKey, boolean>;
  residency: "BD-Dhaka / South Asia" | "EU-Frankfurt" | "US-East" | "Local Edge";
  retentionDays: number; zeroTraining: boolean;
}

export interface TraceStep {
  id: string; agent: AgentKey; rule: string; title: string;
  inputs: Record<string, string>; formulas: string[]; output: string;
  citations: Citation[]; latencyMs: number; confidence: number; verdict: Decision | "PASS" | "INFO";
}
export interface FeederPick { id: string; breakerId: string; name: string; tier: Tier; loadMW: number; customers: number }
export interface SafetyVerdict {
  decision: Decision; confidence: number; threshold: number; reasons: string[];
  kind: RequestKind; requestId?: string; title: string; stationId?: StationId;
  /** Display-rounded engine numbers, keyed by name. The LLM must echo these verbatim. */
  quantities: Record<string, number>;
  assetIds: string[]; loadingState?: LoadingState; nextWindow?: { time: string; marginPct: number };
  feeders?: FeederPick[]; hours?: number; restoration?: string[];
  noticeRequired: boolean; quarantined: boolean; injection: string[];
}
export interface AuditDraft { ts: string; actor: string; action: string; target: string; decision: Decision | "INFO"; detail: string }
export interface AuditEntry extends AuditDraft { seq: number; prevHash: string; hash: string }

export interface RunInput { text: string; request?: RequestInput }
export interface RunPayload { input: string | RunInput; kbDocs?: KbDoc[]; pinnedMemory?: MemoryEntry[]; settings?: Partial<Settings> }
export interface RunResponse {
  answer: string; trace: TraceStep[]; citations: Citation[]; safetyVerdict: SafetyVerdict;
  auditEntries: AuditDraft[]; engine: "live" | "fallback"; modelUsed: string;
}

export interface Signature { signerId: string; vote: "APPROVE" | "REJECT"; reason: string; at: string }
export interface ApprovalItem {
  id: string; title: string; requesterId: string; required: 1 | 2; signatures: Signature[];
  state: "PENDING" | "APPROVED" | "REJECTED"; createdAt: string; verdict: SafetyVerdict; source: string;
}
export interface Notice { id: string; stationId: StationId; startedAt: string; dueAt: string; body: string }
export interface Workflow {
  id: string; name: string; trigger: string; condition: string; action: string; gate: string; audit: string;
  enabled: boolean; threshold: number; request: RequestInput; lastRun?: { at: string; decision: Decision };
}
