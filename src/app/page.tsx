import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import { SingleLineDiagram } from "@/components/ui/SingleLineDiagram";
import { Health, Kpis, Stations } from "@/components/showcase/Overview";

export default function Page() {
  return (
    <div className="wrap space-y-14 pt-8 lg:pt-12">
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <h1>Safe switching decisions for substation control rooms</h1>
          <p className="mt-5 text-lg text-muted">GridWatch AI checks each request from Turag Valley Power coordinators and engineers against telemetry and written procedures. It blocks what is unsafe or untrusted and sends high-impact switching to two engineers with the arithmetic attached.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/demo-user" className="btn btn-primary">Run the coordinator demo</Link>
            <Link href="/app" className="btn">Open the workspace</Link>
          </div>
        </div>
        <div className="tile min-w-0 border-ink p-4 sm:p-6">
          <h2 className="mb-3 text-3xl">Tongi 132/33 kV, live board</h2>
          <SingleLineDiagram />
        </div>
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
            <li key={r.href} className="flex flex-wrap items-baseline gap-x-3 border-b border-seam py-2.5">
              <Link href={r.href} className="link">{r.label}</Link>
              <span className="reading text-muted">{r.href}</span>
              <span className="basis-full text-muted">{r.hint}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
