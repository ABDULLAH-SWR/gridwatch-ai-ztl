import { NextResponse } from "next/server";
import { sha256 } from "@/lib/hash";

export const dynamic = "force-dynamic";
export function GET() {
  return NextResponse.json({
    status: "ok", service: "gridwatch-ai",
    checks: { sha256: sha256("abc") === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", gemini: Boolean(process.env.GEMINI_API_KEY), groq: Boolean(process.env.GROQ_API_KEY) },
    time: new Date().toISOString(),
  });
}
