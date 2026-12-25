"use client";
import { useState, type FormEvent } from "react";
import type { KbDoc, Policy } from "@/types/domain";
import { FEEDERS } from "@/lib/seed";
import { useStore } from "@/lib/store";

/** Adds a document to live retrieval. Optional limits only ever tighten the defaults. */
export function KbDocForm({ onAdded }: { onAdded?: (d: KbDoc) => void }) {
  const { addKbDoc } = useStore();
  const [title, setTitle] = useState(""), [tags, setTags] = useState(""), [body, setBody] = useState(""), [protect, setProtect] = useState<string[]>([]);
  const [lim, setLim] = useState({ minMarginPct: "", minConfidence: "", maxOverbidPct: "" }), [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 4 || body.trim().length < 10) return setError("Give the document a title of 4 characters or more and at least one full sentence.");
    const policy: Policy = {};
    if (protect.length) policy.protectFeederIds = protect;
    for (const k of ["minMarginPct", "minConfidence", "maxOverbidPct"] as const) if (lim[k] !== "" && Number.isFinite(Number(lim[k]))) policy[k] = Number(lim[k]);
    const doc = addKbDoc({ title, tags: tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean), body, policy: Object.keys(policy).length ? policy : undefined });
    if (!doc) return;
    setTitle(""); setTags(""); setBody(""); setProtect([]); setLim({ minMarginPct: "", minConfidence: "", maxOverbidPct: "" }); setError(""); onAdded?.(doc);
  };
  const num = (k: keyof typeof lim, label: string, max: number, step: number) => (
    <div><label className="label" htmlFor={`kb-${k}`}>{label}</label><input id={`kb-${k}`} type="number" min={0} max={max} step={step} className="field" value={lim[k]} onChange={(e) => setLim({ ...lim, [k]: e.target.value })} /></div>
  );
  return (
    <form onSubmit={submit} className="tile space-y-4 p-5" aria-label="Add a knowledge base document">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="kb-title">Title</label><input id="kb-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Bisic feeder protection order" /></div>
        <div><label className="label" htmlFor="kb-tags">Tags, separated by commas</label><input id="kb-tags" className="field" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="shed, feeder, tongi" /></div>
      </div>
      <div><label className="label" htmlFor="kb-body">Text, one clause per line</label><textarea id="kb-body" rows={4} className="field" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Feeder FD-TNG-12 supplies vaccine cold storage and must stay energised." /></div>
      <details className="recess px-4 py-3">
        <summary className="font-bold">Add stricter limits (optional)</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">{num("minMarginPct", "Minimum margin %", 100, 0.5)}{num("minConfidence", "Minimum confidence", 1, 0.01)}{num("maxOverbidPct", "Maximum overbid %", 100, 0.5)}</div>
        <fieldset className="mt-4"><legend className="label">Protect feeders from shedding</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1">{FEEDERS.filter((f) => f.tier !== "T1").map((f) => <label key={f.id} className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-4" checked={protect.includes(f.id)} onChange={(e) => setProtect(e.target.checked ? [...protect, f.id] : protect.filter((x) => x !== f.id))} /><span className="reading">{f.id}</span></label>)}</div>
        </fieldset>
      </details>
      {error && <p role="alert" className="font-bold text-trip">{error}</p>}
      <button type="submit" className="btn btn-primary">Add document</button>
    </form>
  );
}
