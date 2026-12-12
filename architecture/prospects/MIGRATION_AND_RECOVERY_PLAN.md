# PRS — migration and recovery plan (implementation-stage)

**Execution:** **NOT** authorized in P2. Defines requirements for P3+.

## Baseline

- Table: `prospects` from init migration — flat CRM columns, enums `ProspectStatus`, `ProspectPriority`.
- No FK to `Organization`; `convertedOrgId` string nullable.
- Seed: empty prospects.

## Target (canonical)

See [`CANONICAL_DATA_MODEL.md`](CANONICAL_DATA_MODEL.md): research snapshots, typed fields, contacts/locations, provenance, durable research identity.

## Sequencing

| Step | Type | Rollback |
|------|------|----------|
| M1 | Additive columns/tables | Drop new tables only if empty |
| M2 | Backfill script (idempotent) | Re-run safe; no delete |
| M3 | Dual-read period (legacy + new) | Feature flag |
| M4 | Cutover reads to canonical | Reversible via flag |
| M5 | Deprecate legacy fields | **Destructive** — P8 gate only |

## Recovery

- Import jobs: per-batch transaction; dead-letter queue with row errors.
- Research jobs: proposal store separate from canonical until human confirm.
- Conversion saga: outbox or explicit `conversion_attempt` row for partial failure resume (P7).

## Production migration

Reserved **PRS-P9** — options paper only (blue/green vs expand-contract). **No** production execution in P3–P8 without P9 admission.

## Test fixtures

- Synthetic CSV fixtures in repo (no real PII).
- Disposable PG: legacy 10-row seed + round-trip assertions (U-P4-008).