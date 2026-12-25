"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import type { Role } from "@/types/domain";
import { ROUTES } from "@/lib/routes";
import { useStore } from "@/lib/store";
import { ResetButton } from "@/components/ui/ResetButton";
import { EngineBadge } from "@/components/ui/Badges";

const ROLES: Role[] = ["End User", "Operations Admin", "Auditor"];
const PRIMARY = ["/app", "/demo-user", "/demo-admin", "/admin", "/audit"];

export function Navbar() {
  const path = usePathname();
  const { state, setRole } = useStore();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", out);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", out); };
  }, [open]);
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-tile">
      <div ref={box} className="wrap relative flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 lg:flex-nowrap">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="GridWatch AI home">
          <svg aria-hidden viewBox="0 0 32 32" className="size-8"><path d="M4 8h24" stroke="#3B3F8F" strokeWidth="3" /><path d="M16 8v5M16 21v7" stroke="#1F6B45" strokeWidth="3" /><rect x="12" y="13" width="8" height="8" fill="#1F6B45" /></svg>
          <span className="font-display text-[1.7rem] font-bold leading-none">GridWatch AI</span>
        </Link>
        <nav aria-label="Main" className="hidden shrink-0 lg:block">
          <ul className="flex">
            {ROUTES.filter((r) => PRIMARY.includes(r.href)).map((r) => (
              <li key={r.href}><Link href={r.href} aria-current={path === r.href ? "page" : undefined} className="block border-b-[3px] border-transparent px-2.5 py-2 text-[0.95rem] hover:border-seam aria-[current=page]:border-live aria-[current=page]:font-bold">{r.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          <span className="hidden min-w-0 xl:inline-flex"><EngineBadge run={state.lastRun?.response} /></span>
          <button type="button" className="btn btn-sm shrink-0" aria-expanded={open} aria-controls="quick-nav" onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden className="size-4" /> : <Menu aria-hidden className="size-4" />}<span className="max-sm:sr-only">Judge Quick-Nav</span>
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm max-sm:w-full">
          <span className="font-bold lg:sr-only">Role</span>
          <select className="field min-h-9 min-w-0 py-1 sm:w-42 sm:shrink-0" value={state.role} onChange={(e) => setRole(e.target.value as Role)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
        </label>
        {open && (
          <nav id="quick-nav" aria-label="Judge Quick-Nav" className="tile absolute inset-x-3 top-full mt-1 max-h-[75dvh] overflow-y-auto border-ink p-3 shadow-[0_14px_36px_rgb(23_33_28/0.22)] sm:left-auto sm:w-[40rem]">
            <ul className="grid gap-x-4 sm:grid-cols-2">
              {ROUTES.map((r) => (
                <li key={r.href}><Link href={r.href} onClick={() => setOpen(false)} aria-current={path === r.href ? "page" : undefined} className="block rounded-[3px] px-3 py-2 hover:bg-recess aria-[current=page]:bg-live-tint">
                  <span className="flex items-baseline justify-between gap-3"><span className="font-bold">{r.label}</span><span className="reading text-muted">{r.href}</span></span><span className="block text-sm text-muted">{r.hint}</span></Link></li>
              ))}
            </ul>
            <div className="mt-3 border-t border-seam px-3 pt-3"><ResetButton /></div>
          </nav>
        )}
      </div>
    </header>
  );
}
