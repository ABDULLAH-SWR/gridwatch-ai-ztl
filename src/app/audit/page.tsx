import type { Metadata } from "next";
import { AuditView } from "@/components/governance/AuditView";

export const metadata: Metadata = { title: "Audit log", description: "Search, export and verify the hash-chained audit log." };

export default function Page() {
  return <AuditView />;
}
