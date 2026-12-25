import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/Page";
import { ArchDiagram } from "@/components/showcase/ArchDiagram";
import { Table } from "@/components/showcase/Table";

export const metadata: Metadata = { title: "Architecture" };
const c = (s: string) => <code>{s}</code>;

export default function Page() {
  return (
    <>
      <PageHeader title="How a request becomes a decision" lead="Deterministic rules set the gate. A model may explain it, and a person signs what matters." />
      <div className="wrap space-y-12">
        <ArchDiagram />
        <section>
          <h2 className="mb-4">Stack and why</h2>
          <div className="tile p-2 sm:p-4"><Table label="Stack rationale" head={["Choice", "Reason"]} rows={[
            ["Next.js App Router and TypeScript", "Pages and API routes in one typed project, deployable to Vercel."],
            ["React context with localStorage", "No database or login for a demo; state survives reload and can be reset."],
            ["Stateless API routes", "Knowledge, memory and settings travel in each request, so any server instance can answer."],
            ["Pure TypeScript SHA-256", "The audit chain verifies with the same code in browser and server."],
            ["Rules before model", "Numbers and gates are repeatable and do not depend on a model being reachable."],
            ["Inline SVG and Recharts", "The single-line diagram reads the store; charts show load against capacity."],
          ]} /></div>
        </section>
        <section>
          <h2 className="mb-4">API</h2>
          <div className="tile p-2 sm:p-4"><Table label="API routes" min="48rem" head={["Route", "Request", "Response"]} rows={[
            [c("POST /api/agents/run"), c("{ input: string | { text, request }, kbDocs?, pinnedMemory?, settings? }"), c("{ answer, trace, citations, safetyVerdict, auditEntries, engine, modelUsed }")],
            [c("POST /api/workflows/execute"), c("{ workflowId, kbDocs, pinnedMemory, settings }"), "Same shape as an agent run."],
            [c("GET /api/knowledge"), "No body.", c("{ docs }")],
            [c("POST /api/knowledge"), c("{ query, kbDocs? }"), c("{ results: [{ score, matched, citation }] }")],
            [c("POST /api/audit"), c("{ entries }"), c("{ valid, firstBroken, length }")],
            [c("GET /api/health"), "No body.", c("{ status, service, checks: { sha256, gemini, groq }, time }")],
          ]} /></div>
          <p className="mt-3 max-w-[70ch] text-muted">Missing knowledge, memory or settings fall back to the seeded values. A body that is not JSON, or has no input, gets a 400 from the run route.</p>
        </section>
      </div>
    </>
  );
}
