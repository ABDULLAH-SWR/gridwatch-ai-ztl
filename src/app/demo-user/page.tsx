import type { Metadata } from "next";
import { DemoUserClient } from "@/components/workspace/DemoUserClient";

export const metadata: Metadata = { title: "Coordinator demo", description: "Run three coordinator requests with one click each." };

export default function Page() {
  return <DemoUserClient />;
}
