import { NextResponse } from "next/server";
import type { RunPayload } from "@/types/domain";
import { SEED_WORKFLOWS } from "@/lib/seed";
import { runPipeline } from "@/lib/ai/pipeline";

export const maxDuration = 30;

export async function POST(req: Request) {
  let body: (Partial<RunPayload> & { workflowId?: unknown }) | null;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Send a JSON body with a workflowId field." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Send a JSON object with a workflowId field." }, { status: 400 });
  const wf = SEED_WORKFLOWS.find((w) => w.id === body.workflowId);
  if (!wf) return NextResponse.json({ error: `Unknown workflow: ${String(body.workflowId ?? "none")}.` }, { status: 404 });
  const { kbDocs, pinnedMemory, settings } = body;
  return NextResponse.json(await runPipeline({ input: { text: wf.request.title ?? wf.name, request: wf.request }, kbDocs, pinnedMemory, settings }));
}
