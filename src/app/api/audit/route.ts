import { NextResponse } from "next/server";
import type { AuditEntry } from "@/types/domain";
import { firstBroken } from "@/lib/hash";

const validEntry = (e: AuditEntry) => !!e && typeof e === "object" && typeof e.seq === "number" && typeof e.prevHash === "string" && typeof e.hash === "string";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const entries: unknown = body?.entries;
  if (!Array.isArray(entries) || entries.length > 5000 || !entries.every(validEntry))
    return NextResponse.json({ error: "Send { entries }: up to 5000 audit entries, each with seq, prevHash and hash." }, { status: 400 });
  const broken = firstBroken(entries as AuditEntry[]);
  return NextResponse.json({ valid: broken === -1, firstBroken: broken, length: entries.length });
}
