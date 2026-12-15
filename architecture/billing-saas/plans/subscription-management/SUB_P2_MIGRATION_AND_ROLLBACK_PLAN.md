# SUB-P2 — Migration and rollback plan

## Strategy

Expand/contract migrations per PR; no big-bang schema in PR-099. Shadow compare (PR-013) before cutting bridge reads to production traffic.

## Key migrations

| PR | Migration intent | Rollback |
|----|------------------|----------|
| PR-004 | Outbox `aggregateId` UUID column / backfill script | Feature flag revert to legacy emitter; STI listener tolerant |
| PR-010 | Bridge cache table optional | Read fallback to legacy resolver path (one release) |
| PR-013 | Bridge cutover flags per org cohort | Toggle flag; no data loss |
| PR-030 | Discount audit columns | Backward compatible nullable |

## Rollback principles

- No duplicate Stripe subscriptions on rollback — STI commands idempotent.
- Lifecycle ingress remains sole writer; rollback disables new commands, not mirror ingest.
- Documented in each implementation PR description (required template field).

## Production

Deploy rollback requires Owner instruction + CI gate; not part of planning PR.