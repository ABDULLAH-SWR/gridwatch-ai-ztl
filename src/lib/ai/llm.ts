import type { SafetyVerdict } from "@/types/domain";

export interface LlmReply { answer: string; citations: string[] }
export interface Hop { model: string; ok: boolean; note: string; latencyMs: number }
type Raw = { answer?: unknown; echo?: { decision?: unknown; quantities?: Record<string, unknown>; assetIds?: unknown }; citations?: unknown };

/** Accepts a hop only when the model repeats the engine's gate, numbers and IDs exactly, cites nothing unknown and invents no redaction token. */
export function checkEcho(raw: Raw, v: SafetyVerdict, allowed: string[], tokens: string[] = []): string | null {
  if (typeof raw.answer !== "string" || raw.answer.trim().length < 12) return "no answer text";
  if (raw.echo?.decision !== v.decision) return "gate decision mismatch";
  const got = raw.echo?.quantities ?? {}, want = v.quantities;
  if (Object.keys(got).length !== Object.keys(want).length) return "quantity set mismatch";
  for (const [k, n] of Object.entries(want)) if (typeof got[k] !== "number" || got[k] !== n) return `quantity mismatch on ${k}`;
  const ids = Array.isArray(raw.echo?.assetIds) ? raw.echo.assetIds.map(String) : [];
  if (ids.length !== v.assetIds.length || v.assetIds.some((a) => !ids.includes(a))) return "asset ID mismatch";
  if (!Array.isArray(raw.citations) || raw.citations.some((c) => !allowed.includes(String(c)))) return "unknown citation";
  if ((raw.answer.match(/\[[A-Z]+_\d+\]/g) ?? []).some((t) => !tokens.includes(t))) return "invented redaction token";
  return null;
}

function parse(text: string): Raw {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  return JSON.parse(text.slice(s, e + 1)) as Raw;
}

async function gemini(model: string, prompt: string, config: object, ms: number): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", ...config } }),
    signal: AbortSignal.timeout(ms),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  return (j.candidates?.[0]?.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join("");
}
async function groq(prompt: string): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify({ model: "openai/gpt-oss-20b", response_format: { type: "json_object" }, reasoning_effort: "low", messages: [{ role: "user", content: prompt }] }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).choices?.[0]?.message?.content ?? "";
}

/** Runs the cascade. `prompt` must already be redacted. */
export async function explain(prompt: string, v: SafetyVerdict, allowed: string[], tokens: string[] = []): Promise<{ reply?: LlmReply; model?: string; hops: Hop[] }> {
  const hops: Hop[] = [];
  const plan: [string, () => Promise<string>][] = [];
  if (process.env.GEMINI_API_KEY) {
    plan.push(["gemini-3.8-flash", () => gemini("gemini-3.8-flash", prompt, { thinkingConfig: { thinkingLevel: "low" } }, 8000)]);
    plan.push(["gemini-3.5-flash-lite", () => gemini("gemini-3.5-flash-lite", prompt, {}, 6000)]);
  }
  if (process.env.GROQ_API_KEY) plan.push(["openai/gpt-oss-20b", () => groq(prompt)]);
  for (const [model, call] of plan) {
    const t = performance.now();
    const done = (ok: boolean, note: string) => hops.push({ model, ok, note, latencyMs: Math.round(performance.now() - t) });
    try {
      const raw = parse(await call());
      const bad = checkEcho(raw, v, allowed, tokens);
      if (bad) { done(false, `rejected: ${bad}`); continue; }
      done(true, "echo matched");
      return { reply: { answer: String(raw.answer).trim(), citations: (raw.citations as string[]).map(String) }, model, hops };
    } catch (e) {
      const m = e instanceof Error ? e : new Error("unknown");
      done(false, m.name === "TimeoutError" ? "timed out" : m instanceof SyntaxError ? "invalid JSON" : m.message.slice(0, 40));
    }
  }
  return { hops };
}
