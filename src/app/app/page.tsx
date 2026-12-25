import type { Metadata } from "next";
import { WorkspaceClient } from "@/components/workspace/WorkspaceClient";

export const metadata: Metadata = { title: "Workspace", description: "Submit a maintenance, shed, isolation, bid or log request and read how it was decided." };

export default function Page() {
  return <WorkspaceClient />;
}
