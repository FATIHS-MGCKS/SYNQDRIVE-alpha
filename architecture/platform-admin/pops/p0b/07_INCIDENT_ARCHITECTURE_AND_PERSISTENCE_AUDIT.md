# POPS-P0B — Incident architecture and persistence audit

## Verdict summary

| Question | P0B verdict |
|----------|-------------|
| Persisted incident entity? | **NO** — no Prisma model |
| Stable identities? | **YES** — deterministic string keys (`incident:source:…`, `incident:alert:…`) |
| Deduplication / correlation store? | **NO** — recomputed each request |
| Acknowledgement / resolution? | **NO** — enricher sets `state: 'open'` always |
| History / retention? | **NO** product incident history; underlying domain data may exist (payments, logs) |
| Replica/restart behavior | Projection recomputed; no cross-replica incident state |
| Partial dependency failure | Queues **unobserved** → tests assert no worker incident (`run-operational-status-service-path.mjs`) |

## Classification of absence

| Option | Evidence |
|--------|----------|
| Intentional projection-only | Documented in P0A authority matrix; shared with Dashboard |
| Incomplete implementation | Enrichment simulates lifecycle (`timeline`, `impact`) without store |
| Deferred capability | AF09, AF17, POPS-P0B-AF10 — ack/resolve/history |
| Missing operational requirement | Owner F23, compliance-oriented audit trail gap |
| Other authority | Alert logs, billing records, DIMO poll logs — **not** unified incident lifecycle |

**P0B conclusion:** **DESIGN_LIMITATION + ARCHITECTURAL_INCONSISTENCY** — projection presented with lifecycle UX affordances (drawer timeline, state chip) **without** backing store. Not automatic mandate for new DB entity — **P1 Owner Decision** required among: persist lifecycle, downgrade UX, or federate existing domain histories.

## Producers traced

1. Monitoring **alerts** → incidents (warning/critical; vehicle in component string only).
2. Billing **counts** → incidents (threshold >0).
3. Resilience DTO → incidents.
4. Queue critical → incident when observed.
5. Support critical (when wired) → incident; **Ops wiring broken**.

## Consumers

`PlatformOpsService`, `PlatformDashboardService`, Action Center reader, certification tests/scripts.

## Alternatives for P1 (not selected)

- A) Keep projection; strip lifecycle UX.
- B) Append-only incident event store (new module).
- C) Link to external ITSM/webhook.
- D) Federate per-domain histories in drawer only.

See `24_CANDIDATE_P1_OWNER_DECISION_REGISTER.md` § INC-*.