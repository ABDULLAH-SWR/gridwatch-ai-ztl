import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/Page";
import { Deck } from "@/components/showcase/Decks";

export const metadata: Metadata = { title: "Presentation" };
export default function Page() {
  return <><PageHeader title="Presentation" lead="Eight slides on how a request becomes a signed order." /><Deck kind="presentation" /></>;
}
