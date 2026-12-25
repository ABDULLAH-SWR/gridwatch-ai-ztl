type Box = [x: number, y: number, title: string, sub: string, tone?: string];
const BOXES: Box[] = [
  [20, 30, "Browser store", "React context, localStorage"],
  [270, 30, "POST /api/agents/run", "input, KB, memory, settings"],
  [520, 30, "Injection scan", "R10, request, KB, memory", "#A8231B"],
  [520, 150, "Deterministic rules", "R1 to R9 and R11, sets the gate"],
  [270, 150, "PII redaction", "always on before a model"],
  [20, 150, "Model cascade", "two Gemini models, then Groq", "#3B3F8F"],
  [20, 270, "Echo check", "gate, numbers, IDs, citations"],
  [270, 270, "Response", "answer, trace, audit drafts"],
  [520, 270, "Human gate", "0, 1 or 2 signatures", "#7A4F00"],
  [520, 390, "Audit chain", "SHA-256, in the browser store"],
];
const LINKS = ["M230 60H264", "M480 60H514", "M625 90V144", "M520 180H486", "M270 180H236", "M125 210V264", "M230 300H264", "M480 300H514", "M625 330V384", "M520 420H10V60H14"];

export function ArchDiagram() {
  return (
    <div className="tile overflow-x-auto p-3" tabIndex={0} role="group" aria-label="Architecture diagram, scrollable">
      <svg viewBox="0 0 750 470" role="img" aria-label={`Request flow: ${BOXES.map((b) => b[2]).join(", then ")}, then back to the browser store. A blocked injection scan answers at once without a model.`} className="block h-auto w-full min-w-[44rem]" fill="#17211C">
        <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" /></marker></defs>
        {LINKS.map((d) => <path key={d} d={d} fill="none" stroke="#17211C" strokeWidth="2" markerEnd="url(#arrow)" />)}
        {BOXES.map(([x, y, title, sub, tone = "#1F6B45"]) => (
          <g key={title}>
            <rect x={x} y={y} width="210" height="60" rx="3" fill="#F3F5EE" stroke={tone} strokeWidth="2.5" />
            <text x={x + 12} y={y + 26} fontSize="15" fontWeight="700">{title}</text>
            <text x={x + 12} y={y + 46} fontSize="12" fill="#46534A">{sub}</text>
          </g>
        ))}
        <text x="380" y="122" fontSize="12" fill="#A8231B">On a hit: BLOCK, no model call</text>
        <text x="30" y="410" fontSize="12" fill="#46534A">Signatures and audit entries return to the store</text>
      </svg>
    </div>
  );
}
