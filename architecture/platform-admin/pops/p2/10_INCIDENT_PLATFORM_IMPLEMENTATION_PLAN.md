# POPS — Incident platform implementation plan

Consolidates mandate items **11–14** (persistence, lifecycle/recurrence, ingestion/idempotency, temporal integrity).

## Logical → physical mapping (P1 `07_`)

| Logical entity | Planned Prisma surface (P4) | Owner decisions |
|----------------|----------------------------|-----------------|
| `platform_incident` | Stable `publicId`, active fingerprint uniqueness | INC-01, OD-13 |
| `incident_event` | TYPE enum per `09_` | INC-02, OD-13 |
| `incident_idempotency` | UNIQUE(source_system, idempotency_key) | INC-02 |
| `incident_recurrence_link` | Episode linkage | OD-13 C |
| Investigation progress | Shared runbook state | OD-16 B |

## Fingerprint vs identity (OD-13)

- Fingerprint identifies **condition + scope** across episodes.
- **Active** uniqueness: one open episode per fingerprint scope.
- Genuine recurrence after verified recovery → **new** `publicId`, link to prior.

## Ingestion (P5)

Adapters: Billing, Support, monitoring, workers, infra, integrations — each with idempotency key, severity rules, recovery semantics per `p1/09_`.

## Temporal integrity (P4)

All authoritative timestamps persisted UTC; UI localizes. Observations update `lastObservedAt` only — **no** occurrence increment on poll.

## Phase ownership

| Topic | Subphases |
|-------|-----------|
| Schema + migrations | P4.1 |
| Events + idempotency | P4.2 |
| Lifecycle + reopen | P4.3–4.5 |
| Adapters | P5.1–5.3 |