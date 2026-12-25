"use client";
import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { can, useStore } from "@/lib/store";

/** Standard page heading. Keep the lead to one or two sentences. */
export function PageHeader({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pb-8 pt-10 lg:pt-14">
      <div className="max-w-3xl"><h1>{title}</h1><p className="mt-4 max-w-[65ch] text-lg text-muted">{lead}</p></div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}
/** Shows a one-click role switch when the current role cannot use the controls that follow. */
export function RoleNotice({ act }: { act: "submit" | "sign" | "configure" | "knowledge" }) {
  const { state, setRole } = useStore();
  if (can(state.role, act)) return null;
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-[3px] bg-caution-tint p-3 text-caution">
      <Lock aria-hidden className="size-5" /><p className="flex-1 basis-60 font-bold">{state.role} can read this but not change it.</p>
      <button type="button" className="btn btn-sm" onClick={() => setRole("Operations Admin")}>Switch to Operations Admin</button>
    </div>
  );
}
