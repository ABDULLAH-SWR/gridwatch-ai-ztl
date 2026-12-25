# GridWatch AI governance

## Roles
- End User (substation coordinator): submits requests and adds knowledge and memory.
- Operations Admin (two engineers): signs orders, changes settings, runs workflows.
- Auditor (regulatory compliance): read only.

The role switcher demonstrates these rules in the browser. It is not authentication.

## Separation of duties
A requester cannot sign their own order. Two-signature orders need two different engineers. Each signature needs a reason. One rejection closes the item.

## Human oversight
Every shed or isolation order needs a signature. Orders touching a T1 feeder, 10 MW or more, or 10,000 customers or more need two. Low confidence, missing grounding or a paused agent removes automatic clearance.

## Data handling
Personal data is replaced with tokens before any external model call, and this cannot be switched off. Export and purge act on the data in this browser. Residency, retention and zero-training settings are Simulated Policy Control (Production Blueprint).

## Audit
Entries are redacted and hash chained. The chain is held in the browser, so it is evidence of consistency, not an independent ledger.

## Model use
Rules decide. Models only explain, and a reply is discarded unless it repeats the gate, numbers and asset IDs exactly and cites only retrieved documents. Text carrying instructions never reaches a model.

## Limits of the demo
Fictional utility and data, no live telemetry, no database, no authentication, no equipment control. Pattern-based detection can miss unusual personal data or injection wording.
