import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PageHeader } from "@/components/ui/Page";

export const dynamic = "force-static";
const prompt = readFileSync(join(process.cwd(), "master-prompt.txt"), "utf8");
export default function Page() {
  return <><PageHeader title="Build prompt" lead="The full prompt this site was built from, word for word." /><div className="wrap"><pre className="tile reading overflow-x-auto whitespace-pre-wrap p-5">{prompt}</pre></div></>;
}
