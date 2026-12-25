import type { ReactNode } from "react";

/** A table that scrolls inside its own container on narrow screens. */
export function Table({ head, rows, label, min = "32rem" }: { head: string[]; rows: ReactNode[][]; label: string; min?: string }) {
  return (
    <div className="max-w-full overflow-x-auto" tabIndex={0} role="group" aria-label={label}>
      <table className="tbl" style={{ minWidth: min }}>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
