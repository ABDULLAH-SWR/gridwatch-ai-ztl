import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/Page";
import { Deck } from "@/components/showcase/Decks";

export const metadata: Metadata = { title: "Pitch deck" };
export default function Page() {
  return <><PageHeader title="Pitch deck" lead="Ten slides, ending with a proposed one-station pilot." /><Deck kind="pitch" /></>;
}
