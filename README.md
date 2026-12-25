# GridWatch AI

A demonstration control-room assistant for the fictional Turag Valley Power. It checks grid requests against seeded telemetry and written procedures, blocks what is unsafe or untrusted, and sends high-impact switching to two engineers.

## Run locally

    npm install
    npm run dev

Open http://localhost:3000. For a production build: `npm run build && npm start`.

## Environment variables

Both are optional. Without them the app answers in Fallback Mode from the rules.

- `GEMINI_API_KEY`
- `GROQ_API_KEY`

## Project map

- `src/app` pages and API routes
- `src/components/ui` shared parts; `workspace`, `governance`, `showcase` page parts
- `src/lib/ai` rules (`engine.ts`), redaction (`pii.ts`), model cascade (`llm.ts`), order of steps (`pipeline.ts`)
- `src/lib/store.tsx` browser state; `seed.ts` demo data; `hash.ts` audit hashing
- `docs/GOVERNANCE.md` governance notes; `master-prompt.txt` build prompt

## API

| Route | Purpose |
|---|---|
| `POST /api/agents/run` | `{ input, kbDocs?, pinnedMemory?, settings? }` returns `{ answer, trace, citations, safetyVerdict, auditEntries, engine, modelUsed }` |
| `POST /api/workflows/execute` | `{ workflowId, kbDocs, pinnedMemory, settings }`, same response shape |
| `GET /api/knowledge` | Returns `{ docs }`, the seeded procedures |
| `POST /api/knowledge` | `{ query, kbDocs? }` returns `{ results }` from retrieval |
| `POST /api/audit` | `{ entries }` returns `{ valid, firstBroken, length }` |
| `GET /api/health` | Server, hash check, which model keys are present |

No route keeps state.

## Golden test

    node scripts/golden.mjs <baseUrl>

## Interpretations

- Telemetry quality is stored on the asset, falling back to the station, because G7 and G9 are both at Gazipur.
- Margins use the forecast at the window start.
- A knowledge-base minimum margin raises the block floor and never lowers the 15% pass line.
- MEM-03 applies to Savar only.
- A paused agent forces a human signature.
- Requests are filed by the coordinator, so both engineers can sign.
- Seeded breaker state is not sent to the server, so the engine always evaluates seeded telemetry.
