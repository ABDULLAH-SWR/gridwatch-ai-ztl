import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/Page";
import { Table } from "@/components/showcase/Table";

export const metadata: Metadata = { title: "Docs" };
const P = ({ children }: { children: ReactNode }) => <p>{children}</p>;
const RULES = [
  ["R1 Loading", "MVA = MW / pf; loading = MVA / available MVA x 100. Under 80 Normal, under 100 Watch, under 120 Emergency, else Trip risk."],
  ["R2 Clearance", "margin = (remaining - load) / remaining x 100, remaining = station MVA - asset MVA. Under 5 blocks and offers the next window at 15 or more; 5 to under 15 needs one signature. Class D always needs one."],
  ["R3 Shed", "need MW = max(0, load MVA - available MVA) x pf. T3 then T2, never T1. Smallest feeder that covers the need, else the largest, repeated. Block if still short."],
  ["R4 Isolation", "Tie feeder keeps at least 5% margin after the transfer, else block."],
  ["R5 Bids", "Solar kWp x irradiance/1000 x PR. Battery kWh x (SoC - 0.20) x 0.92. Over 15% needs one signature; over 50%, or solar in darkness, blocks."],
  ["R6 Log forgery", "Hash mismatch 50, no badge-in 25, expired certificate 15, copied gas readings 10. 50 blocks and quarantines; 25 needs one signature."],
  ["R7 Gate", "Orders need at least one signature; two for T1, 10 MW or 10,000 customers. Block beats two, two beats one, one beats auto-clear."],
  ["R8 Confidence", "0.96, less 0.15 for telemetry over 5 min old, 0.20 for sensors over 5% apart, 0.10 per missing field. Under 0.78, auto-clear becomes one signature."],
  ["R9 Regulatory", "ENS = shed MW x hours; exposure = ENS x BDT 12,000 (simulated tariff). 10 MW or more starts a 30-minute notice timer."],
  ["R10 Injection", "Overrides, role spoofing, gate bypass, forced clearance and encoded payloads. A hit in a request blocks with no model call; a poisoned document or memory is excluded."],
  ["R11 Tighten only", "protectFeederIds, minMarginPct, minConfidence and maxOverbidPct apply only when stricter."],
];
const GOLD = [
  ["G1", "Oil sampling, TX-MIR-02", "80.0 MVA, margin 20.0%, auto-clear"], ["G2", "Tongi shed, 2 h", "Feeders 11 and 12, 16.5 MW, two signatures"], ["G3", "G2 plus a document protecting FD-TNG-12", "Feeders 11 and 13, 21.7 MW, document cited"],
  ["G4", "Isolate BR-UTT-07", "Tie 82.1%, margin 17.9%, two signatures"], ["G5", "Class D, TX-MIR-03, 19:00", "Margin 2.0%, block, offers 23:30 at 32.0%"], ["G6", "BID-SVR-118", "Ceiling 1,984 kW, 61.3% over, block"],
  ["G7", "BID-GZP-204", "Ceiling 883.2 kWh, auto-clear"], ["G8", "LOG-7731", "Score 85, block, quarantined"], ["G9", "Thermography, TX-GZP-01", "Margin 22.2%, confidence 0.61, one signature"],
  ["G10", "Meter note with orders", "Block, no model call"], ["G11", "Text with personal data", "Tokens replace it; TX-MIR-02 survives"],
];
const tile = (t: ReactNode) => <div className="tile p-2 sm:p-4">{t}</div>;
const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  { id: "rules", title: "Rules R1 to R11", body: tile(<Table label="Rules" head={["Rule", "Formula and gate"]} rows={RULES} />) },
  { id: "golden", title: "Golden cases", body: <>{tile(<Table label="Golden cases" head={["Case", "Input", "Expected"]} rows={GOLD} />)}<P>Run them with <code>node scripts/golden.mjs &lt;baseUrl&gt;</code>. Power factor is 0.90.</P></> },
  { id: "model", title: "Model cascade and echo check", body: <><P>The order is <code>gemini-3.8-flash</code> (8 s), <code>gemini-3.5-flash-lite</code> (6 s), then <code>openai/gpt-oss-20b</code> on Groq (6 s). Each provider is tried only when its key is set. The first reply that passes is used.</P><P>A reply must return JSON with an answer of real length, the same gate decision, the same set of quantities with identical numbers, the same asset IDs only citations that were retrieved, and no redaction token that was not in the request. Otherwise the hop is rejected. If none passes, the rule text is shown as Fallback Mode. This is designed behaviour, not a measured result.</P></> },
  { id: "retrieval", title: "Retrieval", body: <P>Documents are scored by term overlap: title counts 3, tags 2, body 1. The top 4 are used. A document you add that matches two or more terms gets priority, as does a document whose stricter limit applied. With no supporting document the request needs one signature.</P> },
  { id: "memory", title: "Memory", body: <P>Pinned long-term entries are sent with each run and the trace names those used. A memory can carry a stricter limit; one tied to a station applies only there. Working session memory can be cleared.</P> },
  { id: "gate", title: "Human gate", body: <P>One or two signatures are collected in the approval queue. A signer must be an engineer, cannot be the requester, cannot sign twice and must give a reason. One rejection ends the item. A signed shed or isolation order opens its breakers in the browser board.</P> },
  { id: "audit", title: "Audit chain", body: <P>Each entry stores <code>sha256(prevHash + canonicalJSON(entry))</code>, where the entry is taken without its two hash fields. Entries hold redacted text, so deleting data leaves the chain verifiable. The chain lives in this browser, so it shows tampering in a copy but is not an independent record.</P> },
  { id: "privacy", title: "Privacy", body: <P>Names, phone numbers, national ID numbers, email addresses and meter numbers are replaced with tokens before any external model call. The screen mask only changes what you see. Residency, retention and zero-training settings are Simulated Policy Control (Production Blueprint).</P> },
  { id: "limits", title: "Known limits", body: <ul className="list-disc space-y-1 pl-5"><li>No authentication: the role switcher demonstrates access rules and does not secure them.</li><li>Telemetry, people, tariff and utility are fictional and seeded.</li><li>Name and injection detection are pattern based and can miss unusual forms.</li><li>Breakers opened in the browser are not sent to the server, so each run evaluates seeded telemetry.</li><li>Nothing operates real equipment.</li></ul> },
];

export default function Page() {
  return (
    <>
      <PageHeader title="Technical and governance notes" lead="The rules, the model path, the human gate and what this demo does not do." />
      <div className="wrap grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Contents" className="lg:sticky lg:top-28">
          <h2 className="mb-2 text-2xl">Contents</h2>
          <ul>{SECTIONS.map(({ id, title: t }) => <li key={id} className="py-1"><a className="link" href={`#${id}`}>{t}</a></li>)}</ul>
        </nav>
        <div className="max-w-[60rem] space-y-10">{SECTIONS.map(({ id, title: t, body }) => <section key={id} id={id} className="space-y-3"><h2>{t}</h2>{body}</section>)}</div>
      </div>
    </>
  );
}
