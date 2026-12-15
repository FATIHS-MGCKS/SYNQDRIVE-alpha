# STI-P2 — Reconciliation, recovery, and operations plan

**Package:** STI-PLAN-A06  
**Primary PR:** STI-P2-PR-018, STI-P2-PR-020  
**Findings:** STI-F017, STI-F018, STI-F022, STI-F027

## Reconciliation

Scheduled and on-demand jobs comparing authoritative Stripe objects vs local mirrors:

| Domain | Divergence actions |
|--------|-------------------|
| Customer | Re-fetch + mapping repair |
| Subscription | Command SUB resync or enqueue provider push |
| Invoice / payment | Mirror repair; alert if amount mismatch |
| Payment methods | Re-list from Stripe |
| Catalog projection | Alert; manual runbook if OPD-04 not armed |

## Retry, DLQ, replay

- Reuse **PostgreSQL**, **Redis**, **BullMQ**, existing outbox patterns
- Classify **transient** (rate limit, network) vs **permanent** (invalid id, auth)
- DLQ inspection UI/API for authorized operators only (IAM)
- **Authorized replay** with idempotency keys; audit log every replay

## Observability (STI-F027)

- Structured logs: `orgId`, `stripeEventId`, `commandId` — no secrets/PCI
- Metrics: webhook lag, DLQ depth, reconciliation drift count, sync loop prevented counter
- Alerts on sustained DLQ growth and reconciliation failure

## Security

- Secret rotation without code deploy where possible
- Replay requires explicit permission + reason code

## Infrastructure

No new VPS or separate infra without separate Owner approval — extend existing workers only.