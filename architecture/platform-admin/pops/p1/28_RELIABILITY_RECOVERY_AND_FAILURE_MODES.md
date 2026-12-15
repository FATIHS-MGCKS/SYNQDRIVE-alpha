# POPS-P1 — Reliability, recovery, and failure modes

## Incident Authority failures

| Failure | System response | Operator UX |
|---------|-----------------|-------------|
| DB unavailable | API 503; read cache if fresh | Banner + stale data warning |
| Ingestion flood | Rate limit per source | Backpressure alert to ops |
| Split-brain (dual-write M1) | Diff telemetry only | No operator-facing dual state |

## Health publisher failures

Fail **closed** on dimension: `unknown` + reason — never silent `healthy` (P0B evaluator variance).

## Diagnostic provider timeout

Partial bundle per `11_`; incident lifecycle unaffected.

## Dashboard dependency

If Incident API down, Dashboard Action Center shows degraded empty state with last `evaluatedAt` — does not re-enable projection authority (M3).

## Queue unobserved

Preserve P0B behavior: no synthetic worker incident without observation — document in runbook (`21_`).

## Disaster recovery

Incident DB included in platform backup; RPO/RTO follow resilience module — no separate store.

## Recovery detection

Automated `recovery_detected` requires consecutive green observations (default 2 polls) to reduce flap — configurable P2.