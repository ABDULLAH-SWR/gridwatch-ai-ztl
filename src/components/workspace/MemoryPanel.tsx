"use client";
import { useState, type FormEvent } from "react";
import { can, fmtTs, useStore } from "@/lib/store";

export function MemoryPanel() {
  const { state, mask, clearSession, addMemory, updateMemory, deleteMemory } = useStore();
  const [text, setText] = useState(""), [pin, setPin] = useState(false);
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const locked = !can(state.role, "knowledge");
  const add = (e: FormEvent) => { e.preventDefault(); if (text.trim() && addMemory(text, [], pin)) { setText(""); setPin(false); } };
  const save = () => { if (edit?.text.trim() && updateMemory(edit.id, { text: edit.text.trim() })) setEdit(null); };
  return (
    <section aria-label="Agent memory" className="tile grid min-w-0 grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-8 p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">Working Session Memory</h2>
        <button type="button" className="btn btn-sm" disabled={!state.session.length} onClick={clearSession}>Clear session</button>
      </div>
      {state.session.length ? <ul className="mt-3 max-h-[30rem] overflow-y-auto" tabIndex={0}>{state.session.map((s) => <li key={s.id} className="border-t border-seam py-2 text-[0.95rem]"><span className="reading text-muted">{fmtTs(s.at)}</span> {mask(s.text)}</li>)}</ul> : <p className="mt-2 text-muted">Empty. Each run adds one line here.</p>}
      </div>
      <div className="min-w-0">
      <h2 className="text-3xl">Episodic Long-Term Memory</h2>
      <p className="mt-1 text-muted">Pinned entries are sent with every run.</p>
      <form onSubmit={add} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-60"><span className="label">New memory</span><input className="field" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <label className="flex min-h-11 items-center gap-2 font-bold"><input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} />Pin</label>
        <button type="submit" className="btn" disabled={locked || !text.trim()}>Add memory</button>
      </form>
      <ul className="mt-4 max-h-[28rem] overflow-y-auto">
        {state.memory.map((m) => (
          <li key={m.id} className="border-t border-seam py-2.5 xl:flex xl:items-start xl:gap-5 [&>:first-child]:flex-1">
            {edit?.id === m.id ? <label><span className="label">Edit {m.id}</span><textarea className="field" rows={3} value={edit.text} onChange={(e) => setEdit({ id: m.id, text: e.target.value })} /></label> : <p>{mask(m.text)}</p>}
            <div className="mt-2 flex shrink-0 flex-wrap items-center gap-2 xl:mt-0">
              <span className="reading mr-auto text-muted">{m.id}{m.pinned ? ", pinned" : ""}</span>
              {edit?.id === m.id ? <><button type="button" className="btn btn-sm btn-primary" onClick={save}>Save</button><button type="button" className="btn btn-sm" onClick={() => setEdit(null)}>Cancel</button></> : <>
                <button type="button" className="btn btn-sm" aria-pressed={m.pinned} disabled={locked} onClick={() => updateMemory(m.id, { pinned: !m.pinned })}>{m.pinned ? "Unpin" : "Pin"}</button>
                <button type="button" className="btn btn-sm" disabled={locked} onClick={() => setEdit({ id: m.id, text: m.text })}>Edit</button>
                <button type="button" className="btn btn-sm" disabled={locked} onClick={() => deleteMemory(m.id)}>Delete</button>
              </>}
            </div>
          </li>
        ))}
      </ul>
      {!state.memory.length && <p className="mt-2 text-muted">No memories stored.</p>}
      </div>
    </section>
  );
}
