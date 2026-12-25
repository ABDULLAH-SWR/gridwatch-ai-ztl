import type { Metadata } from "next";
import { DataView } from "@/components/governance/DataView";

export const metadata: Metadata = { title: "Data and knowledge", description: "Knowledge base, retrieval tester, data lineage, export and purge." };

export default function Page() {
  return <DataView />;
}
