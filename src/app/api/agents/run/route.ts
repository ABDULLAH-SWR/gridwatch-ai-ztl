import { NextResponse } from "next/server";
import type { RunPayload } from "@/types/domain";
import { runPipeline } from "@/lib/ai/pipeline";

export const maxDuration = 30;

export async function POST(req: Request) {
  let body: Partial<RunPayload>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Send a JSON body with an input field." }, { status: 400 }); }
  const { input } = body ?? {};
  if (typeof input !== "string" && !(input && typeof input === "object")) return NextResponse.json({ error: "Add an input: a string, or { text, request }." }, { status: 400 });
  return NextResponse.json(await runPipeline({ ...body, input }));
}
