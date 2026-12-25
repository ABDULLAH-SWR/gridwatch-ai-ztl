import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import { HeroBoard } from "@/components/showcase/ShedLedger";
import { Health, Kpis, Stations } from "@/components/showcase/Overview";

export default function Page() {
  return (
    <div className="wrap space-y-16 pt-8 lg:pt-10">
      <section>
        <h1 className="max-w-[28ch] text-[clamp(3rem,6.6vw,5.75rem)] leading-[0.92]">Safe switching decisions for substation control rooms</h1>
        <div className="mb-8 mt-6 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
          <p className="max-w-[62ch] flex-1 basis-80 text-lg text-muted">GridWatch AI checks each request against telemetry and written procedures. It blocks what is unsafe or untrusted, and sends high-impact switching to two engineers with the arithmetic attached.</p>
          <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:flex-col">
            <Link href="/demo-user" className="btn btn-primary">Run the coordinator demo</Link>
            <Link href="/app" className="btn">Open the workspace</Link>
          </div>
        </div>
        <HeroBoard />
      </section>
      <section>
        <h2 className="mb-4">Outcomes against demo targets</h2>
        <div className="tile p-2 sm:p-4"><Kpis /></div>
      </section>
      <section className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <h2 className="mb-4">Station loading</h2>
          <div className="tile p-2 sm:p-4"><Stations /></div>
        </div>
        <Health />
      </section>
      <section>
        <h2 className="mb-4">Judge directory</h2>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-10 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
          {ROUTES.map((r) => (
            <li key={r.href} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-baseline gap-x-4 border-t border-seam py-2.5">
              <Link href={r.href} className="link">{r.label}</Link>
              <span className="text-muted">{r.hint}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
