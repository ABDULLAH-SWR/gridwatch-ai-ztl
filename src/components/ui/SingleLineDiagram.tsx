"use client";
import type { StationId } from "@/types/domain";
import { FEEDERS, PF, TOTAL_MVA, TRANSFORMERS, stationById } from "@/lib/seed";
import { useStore } from "@/lib/store";

/** Live single-line diagram. Open breakers come from the store, so a signed order shows here at once. */
export function SingleLineDiagram({ stationId = "TNG", marked = [] }: { stationId?: StationId; marked?: string[] }) {
  const { state } = useStore();
  const st = stationById(stationId)!, txs = TRANSFORMERS.filter((t) => t.stationId === stationId), fds = FEEDERS.filter((f) => f.stationId === stationId);
  const open = (b: string) => state.openBreakers.includes(b);
  const load = st.loadMW - fds.filter((f) => open(f.breakerId)).reduce((a, f) => a + f.loadMW, 0);
  const avail = TOTAL_MVA(stationId), pct = (load / PF / avail) * 100;
  const W = 760, fx = (i: number) => 70 + (i * (W - 140)) / Math.max(1, fds.length - 1), tx = (i: number) => (W * (i + 1)) / (txs.length + 1);
  const tone = pct >= 100 ? "#A8231B" : pct >= 80 ? "#7A4F00" : "#1F6B45";
  const desc = `${st.name} single-line diagram. ${txs.map((t) => `${t.id} ${t.status === "TRIPPED" ? "tripped" : "in service"}`).join(", ")}. Loading ${pct.toFixed(1)} percent. Open breakers: ${fds.filter((f) => open(f.breakerId)).map((f) => f.breakerId).join(", ") || "none"}.`;
  return (
    <figure>
      <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={`${st.name} diagram, scrollable`}>
        <svg viewBox={`0 0 ${W} 430`} role="img" aria-label={desc} className="block h-auto w-full min-w-[40rem]" fontFamily="var(--font-martian), monospace" fontSize="12" fill="#17211C">
          <text x="8" y="24" fill="#3B3F8F" fontWeight="600">132 kV</text><path d={`M8 38H${W - 8}`} stroke="#3B3F8F" strokeWidth="6" />
          {txs.map((t, i) => { const on = t.status === "IN_SERVICE", c = on ? "#1F6B45" : "#A8231B", x = tx(i); return (
            <g key={t.id}>
              <path d={`M${x} 41V62M${x} 76V96M${x} 144V166M${x} 180V200`} stroke={c} strokeWidth="4" strokeDasharray={on ? undefined : "3 5"} />{on && <path d={`M${x} 144V166`} className="flow" stroke="#F3F5EE" strokeWidth="2" />}
              {[62, 166].map((y) => <rect key={y} x={x - 7} y={y} width="14" height="14" fill={on ? c : "#F3F5EE"} stroke={c} strokeWidth="3" />)}
              <circle cx={x} cy="110" r="15" fill="none" stroke={c} strokeWidth="4" /><circle cx={x} cy="130" r="15" fill="none" stroke={c} strokeWidth="4" />
              <text x={x + 26} y="112" fontWeight="600">{t.id}</text><text x={x + 26} y="131" fill={c}>{t.mva} MVA {on ? "in service" : "TRIPPED"}</text>
            </g>); })}
          <text x="8" y="192" fill={tone} fontWeight="600">33 kV</text><path d={`M8 203H${W - 8}`} stroke={tone} strokeWidth="6" />
          {fds.map((f, i) => { const o = open(f.breakerId), c = o ? "#A8231B" : "#1F6B45", x = fx(i), m = !o && marked.includes(f.breakerId); return (
            <g key={f.id}>
              {m && <rect x={x - 58} y="226" width="116" height="166" rx="3" fill="#F0E2BF" stroke="#7A4F00" strokeWidth="2" strokeDasharray="6 4" />}
              <path d={`M${x} 206V238`} stroke="#1F6B45" strokeWidth="4" /><path d={`M${x} 254V312`} stroke={c} strokeWidth="4" strokeDasharray={o ? "3 6" : undefined} />{!o && <path d={`M${x} 254V312`} className="flow" stroke="#F3F5EE" strokeWidth="2" />}
              <rect x={x - 8} y="238" width="16" height="16" fill={o ? "#F3F5EE" : c} stroke={c} strokeWidth="3" />
              <path d={`M${x - 7} 312h14l-7 11z`} fill={c} />
              <text x={x} y="346" textAnchor="middle" fontWeight="600">{f.breakerId}</text><text x={x} y="365" textAnchor="middle">{f.loadMW.toFixed(1)} MW</text><text x={x} y="384" textAnchor="middle" fill={o ? "#A8231B" : m ? "#7A4F00" : "#46534A"} fontWeight={m || o ? 600 : undefined}>{f.tier} {o ? "OPEN" : m ? "to shed" : "closed"}</text>
            </g>); })}
          <text x="8" y="420" fontSize="11" fill="#46534A">Filled square: closed. Hollow square: open.</text>
        </svg>
      </div>
      <p className="mt-2 text-sm text-muted sm:hidden">Swipe the diagram sideways to see every feeder.</p>
      <figcaption className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t-2 border-ink pt-3">
        <span className="font-display text-3xl font-bold" style={{ color: tone }}>{pct.toFixed(1)}% loaded</span><span className="reading">{load.toFixed(1)} MW on {avail} MVA</span>
        <span className="font-bold" style={{ color: tone }}>{pct >= 120 ? "Trip risk" : pct >= 100 ? "Emergency" : pct >= 80 ? "Watch" : "Normal"}</span>
      </figcaption>
    </figure>
  );
}
