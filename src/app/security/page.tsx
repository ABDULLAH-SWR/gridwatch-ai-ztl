import type { Metadata } from "next";
import { SecurityView } from "@/components/governance/SecurityView";

export const metadata: Metadata = { title: "Security", description: "OWASP mapping, redaction and injection testers, and compliance status." };

export default function Page() {
  return <SecurityView />;
}
