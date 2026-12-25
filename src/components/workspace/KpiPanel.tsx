"use client";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { DEMO_TARGETS, selectKpis, useStore } from "@/lib/store";

export function KpiPanel() {
  const { state } = useStore();
  const k = selectKpis(state);
  const data = [
    { name: "Cleared", n: k.cleared, fill: "#1F6B45" }, { name: "Reviewed", n: k.reviewed, fill: "#7A4F00" },
    { name: "Blocked", n: k.blocked, fill: "#A8231B" }, { name: "Waiting", n: k.pending, fill: "#3B3F8F" },
  ];
  return (
    <section aria-labelledby="kpi-h" className="tile grid gap-8 p-5 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <div className="min-w-0">
        <h2 id="kpi-h">Decisions so far</h2>
        <p className="mt-2 text-muted">{k.runs} runs in the audit chain. {k.openBreakers} {k.openBreakers === 1 ? "breaker" : "breakers"} open. {k.notices} regulator {k.notices === 1 ? "notice" : "notices"} drafted.</p>
        <div className="mt-4 h-56" role="img" aria-label={data.map((d) => `${d.name} ${d.n}`).join(", ")}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 500, height: 224 }}>
            <BarChart data={data} margin={{ top: 22, right: 4, left: 4, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fill: "#17211C", fontSize: 13 }} stroke="#17211C" tickLine={false} />
              <YAxis hide allowDecimals={false} />
              <Bar dataKey="n" barSize={56} isAnimationActive={false}>{data.map((d) => <Cell key={d.name} fill={d.fill} />)}<LabelList dataKey="n" position="top" fill="#17211C" /></Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="min-w-0">
        <h3>Demo targets</h3>
        <dl className="mt-3">{DEMO_TARGETS.map((t) => (
          <div key={t.label} className="flex items-baseline justify-between gap-4 border-t border-seam py-3">
            <dt>{t.label}<span className="block text-sm text-muted">Before: {t.before}</span></dt><dd className="font-display text-3xl font-bold text-live">{t.target}</dd>
          </div>
        ))}</dl>
        <p className="text-sm text-muted">Orders signed by two engineers in this session: {k.dualOrders ? `${Math.round(k.dualPct)}% of ${k.dualOrders}` : "none yet"}.</p>
      </div>
    </section>
  );
}
