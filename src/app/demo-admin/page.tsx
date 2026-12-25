import type { Metadata } from "next";
import { DemoAdminClient } from "@/components/workspace/DemoAdminClient";

export const metadata: Metadata = { title: "Control engineer demo", description: "Sign a load shed, review a hospital isolation and block a hostile meter note." };

export default function Page() {
  return <DemoAdminClient />;
}
