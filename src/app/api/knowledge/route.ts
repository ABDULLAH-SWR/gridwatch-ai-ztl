import { NextResponse } from "next/server";
import type { KbDoc } from "@/types/domain";
import { SEED_KB } from "@/lib/seed";
import { retrieve } from "@/lib/ai/engine";

export function GET() {
  return NextResponse.json({ docs: SEED_KB });
}

const validDoc = (d: KbDoc) => !!d && typeof d.id === "string" && typeof d.title === "string" && Array.isArray(d.tags) && Array.isArray(d.clauses) && d.clauses.every((c) => !!c && typeof c.text === "string");

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim().slice(0, 2000) : "";
  if (!query) return NextResponse.json({ error: "Send a JSON body with a non-empty query string." }, { status: 400 });
  const docs: KbDoc[] = body.kbDocs ?? SEED_KB;
  if (!Array.isArray(docs) || !docs.every(validDoc)) return NextResponse.json({ error: "kbDocs must be a list of documents with id, title, tags and clauses." }, { status: 400 });
  const results = retrieve(query, "QUESTION", docs).map(({ score, matched, citation }) => ({ score, matched, citation }));
  return NextResponse.json({ results });
}
