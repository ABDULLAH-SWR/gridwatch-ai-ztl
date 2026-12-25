import type { Metadata } from "next";
import { AdminView } from "@/components/governance/AdminView";

export const metadata: Metadata = { title: "Admin controls", description: "Agent switches, thresholds, workflows, access matrix and approvals." };

export default function Page() {
  return <AdminView />;
}
