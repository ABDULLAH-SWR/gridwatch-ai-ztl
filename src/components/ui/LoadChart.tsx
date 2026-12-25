"use client";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { StationId } from "@/types/domain";
import { TOTAL_MVA, indexToTime, stationById } from "@/lib/seed";

/** 24 h load in MVA against capacity still in service. `outMVA` removes a transformer that is under work. */
export function LoadChart({ stationId, height = 280, outMVA = 0 }: { stationId: StationId; height?: number; outMVA?: number }) {
  const s = stationById(stationId)!, cap = TOTAL_MVA(stationId) - outMVA, what = outMVA ? `${cap} MVA with ${outMVA} MVA under work` : `${cap} MVA in service`;
  const data = s.curve.map((mw, i) => ({ t: indexToTime(i), mva: Math.round((mw / s.pf) * 10) / 10 }));
  const top = Math.ceil((Math.max(cap, ...data.map((d) => d.mva)) * 1.05) / 20) * 20;
  const over = data.filter((d) => d.mva > cap), unit = top > 100 ? 40 : 20;
  return (
    <div role="img" aria-label={`${s.name} load over 24 hours against ${what}. Peak ${Math.max(...data.map((d) => d.mva))} MVA.`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height }}>
        <LineChart data={data} margin={{ top: 18, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="#C3CCB8" vertical={false} />
          <XAxis dataKey="t" ticks={data.filter((_, i) => i % 8 === 0).map((d) => d.t)} interval="equidistantPreserveStart" minTickGap={14} tick={{ fill: "#46534A", fontSize: 12 }} stroke="#17211C" tickLine={false} />
          <YAxis domain={[0, top]} ticks={Array.from({ length: Math.floor(top / unit) + 1 }, (_, i) => i * unit)} tick={{ fill: "#46534A", fontSize: 12 }} axisLine={false} tickLine={false} />
          {over.length > 0 && <ReferenceArea x1={over[0].t} x2={over[over.length - 1].t} y1={cap} y2={top} fill="#F3D6CF" fillOpacity={0.8} label={{ value: "Over capacity", position: "insideTopRight", fill: "#A8231B", fontSize: 13 }} />}
          <Tooltip contentStyle={{ background: "#F3F5EE", border: "1px solid #17211C", borderRadius: 3 }} formatter={(v) => [`${v} MVA`, "Load"]} />
          <ReferenceLine y={cap} stroke="#A8231B" strokeWidth={2} strokeDasharray="6 4" label={{ value: what, position: "insideBottomLeft", fill: "#A8231B", fontSize: 13, fontWeight: 700 }} />
          <Line dataKey="mva" stroke="#1F6B45" strokeWidth={3} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
