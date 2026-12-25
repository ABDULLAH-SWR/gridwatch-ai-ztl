"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Side drawer on a native dialog: focus trap and Escape come from the browser. */
export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label={title}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-xl bg-tile text-ink backdrop:bg-ink/45 open:block">
      {open && <div className="drawer flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 border-b-2 border-ink px-5 py-4"><h2 className="text-3xl">{title}</h2><button type="button" className="btn btn-sm" onClick={onClose}><X aria-hidden className="size-4" />Close</button></div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>}
    </dialog>
  );
}
