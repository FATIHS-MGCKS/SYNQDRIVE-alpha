# P4-PR2 — Transactional subscription price assignment outbox

**Date:** 2026-12-10  
**Authority:** [`SUBSCRIPTION_PRICE_ASSIGNMENT.md`](contracts/SUBSCRIPTION_PRICE_ASSIGNMENT.md)

## BEFORE

- `MASTER_SUBSCRIPTION_SELECT_PRICE_VERSION` mutated subscription items outside the same database transaction as outbox enqueue (F03 gap).
- Scheduled price-version changes did not defer Stripe-primary outbox until execution; no `SCHEDULED_ASSIGNMENT_STALE` durable failure path.

## CHANGE

- `SubscriptionPriceAssignmentService` — Serializable locks, assignable revalidation, `SUBSCRIPTION_CHANGED` outbox with `sub-price-version:*` idempotency keys.
- `BillingCommandService.handlerInTransaction` — mutation + audit + outbox + command finalize in one Serializable transaction.
- Scheduled plan changes create `master_subscription.execute_scheduled_price_version` commands (`PROCESSING`) plus audit-only `SUBSCRIPTION_PRICE_VERSION_SCHEDULED` outbox (email consumer only).
- `SubscriptionScheduledPriceAssignmentExecutorService` + leader-guarded worker — revalidates at `effectiveAt`; stale → command `FAILED` / `SCHEDULED_ASSIGNMENT_STALE`, no Stripe-primary enqueue.
- PG suite: `pricebook-p4-assign-outbox.postgres.integration`.

## Non-effects

- HTTP DELETE draft versions remain disabled (P4-PR3).
- Publish does not migrate existing subscriptions (OWN-10 unchanged).

## Validation

- `npm run build` (backend)
- `test:billing:pricebook-publish:postgres` (CI disposable PG)