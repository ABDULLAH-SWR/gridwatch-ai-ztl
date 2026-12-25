"use client";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { StationId } from "@/types/domain";
import { TOTAL_MVA, indexToTime, stationById } from "@/lib/seed";

/** 24 h load in MVA against capacity still in service. */
export function LoadChart({ stationId, height = 280 }: { stationId: StationId; height?: number }) {
  const s = stationById(stationId)!, cap = TOTAL_MVA(stationId);
  const data = s.curve.map((mw, i) => ({ t: indexToTime(i), mva: Math.round((mw / s.pf) * 10) / 10 }));
  return (
    <div role="img" aria-label={`${s.name} load over 24 hours against ${cap} MVA in service. Peak ${Math.max(...data.map((d) => d.mva))} MVA.`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height }}>
        <LineChart data={data} margin={{ top: 18, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="#C3CCB8" vertical={false} />
          <XAxis dataKey="t" interval={7} tick={{ fill: "#46534A", fontSize: 12 }} stroke="#17211C" tickLine={false} />
          <YAxis domain={[0, Math.ceil((Math.max(cap, ...data.map((d) => d.mva)) * 1.12) / 10) * 10]} tick={{ fill: "#46534A", fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: "#F3F5EE", border: "1px solid #17211C", borderRadius: 3 }} formatter={(v) => [`${v} MVA`, "Load"]} />
          <ReferenceLine y={cap} stroke="#A8231B" strokeWidth={2} strokeDasharray="6 4" label={{ value: `${cap} MVA in service`, position: "insideTopLeft", fill: "#A8231B", fontSize: 13, fontWeight: 700 }} />
          <Line dataKey="mva" stroke="#1F6B45" strokeWidth={3} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
