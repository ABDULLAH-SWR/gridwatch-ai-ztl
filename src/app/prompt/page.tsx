import type { Metadata } from "next";
import Link from "next/link";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PageHeader } from "@/components/ui/Page";
import { Table } from "@/components/showcase/Table";

export const dynamic = "force-static";
export const metadata: Metadata = { title: "Prompt" };
const prompt = readFileSync(join(process.cwd(), "master-prompt.txt"), "utf8");
const MAP: [string, string, string, string][] = [
  ["1. Product and flows", "/demo-user", "Coordinator demo", "src/lib/seed.ts"],
  ["2. Tech and API", "/architecture", "Architecture", "src/lib/ai/pipeline.ts, src/lib/ai/llm.ts"],
  ["3. Engine R1 to R11", "/docs", "Docs", "src/lib/ai/engine.ts"],
  ["3. Golden cases", "/docs", "Docs", "scripts/golden.mjs"],
  ["4. Agents, memory, knowledge", "/app", "Workspace", "src/lib/store.tsx"],
  ["4. Workflows", "/admin", "Admin", "src/lib/seed.ts"],
  ["5. Design and routes", "/", "Overview", "src/app/globals.css, src/lib/routes.ts"],
  ["Privacy and security", "/security", "Security", "src/lib/ai/pii.ts"],
  ["Audit", "/audit", "Audit", "src/lib/hash.ts"],
];

export default function Page() {
  return (
    <>
      <PageHeader title="Build prompt" lead="The full prompt this site was built from, word for word, with a map to where each part lives." />
      <div className="wrap space-y-10">
        <section>
          <h2 className="mb-4">Rubric map</h2>
          <div className="tile p-2 sm:p-4"><Table label="Rubric map" head={["Spec section", "In the product", "In the code"]} rows={MAP.map(([s, href, label, code]) => [s, <Link key="l" href={href} className="link">{label}</Link>, <code key="c">{code}</code>])} /></div>
        </section>
        <section>
          <h2 className="mb-4">Verbatim prompt</h2>
          <pre className="tile reading overflow-x-auto whitespace-pre-wrap break-words p-5">{prompt}</pre>
        </section>
      </div>
    </>
  );
}
