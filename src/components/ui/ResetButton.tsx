"use client";
import { RotateCcw } from "lucide-react";
import { useStore } from "@/lib/store";

export function ResetButton() {
  const { reset } = useStore();
  return <button type="button" className="btn btn-sm" onClick={reset}><RotateCcw aria-hidden className="size-4" />Reset Demo Data</button>;
}
