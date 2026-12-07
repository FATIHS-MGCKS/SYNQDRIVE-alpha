# Subscription price assignment (closes RC-14, S-6; OWN-10) — F03 transactional outbox

## Canonical validator

`assertPriceVersionAssignable(priceVersionId, priceBookId, assignAt, context)` — used by all assignment paths.

DRAFT / ineligible / outside window ⇒ 409 `PRICE_VERSION_NOT_ASSIGNABLE`.

## Transactional outbox (F03 — corrects prior “after commit” wording)

All subscription mutations that change billable `priceVersionId` (immediate or at scheduled execution) MUST in **one database transaction**:

1. Lock subscription (`FOR UPDATE`) + items as needed
2. Revalidate assignable at `assignAt`
3. Persist subscription/item rows + audit
4. `BillingDomainEventOutboxService.enqueue(tx, { eventType: SUBSCRIPTION_CHANGED, ... })`

**Dispatch** to Stripe/orchestrator occurs only **after** commit via existing outbox processor — never enqueue outside the mutation transaction.

### Idempotency and recovery

| Concern | Rule |
|---------|------|
| Idempotency key | stable per mutation intent e.g. `sub-price-version:{subscriptionId}:{itemId}:{targetVersionId}:{assignAt}` |
| Duplicate delivery | consumer idempotent via key + Stripe idempotency |
| Crash after commit | outbox retries |
| Ordering | per-subscription FIFO by `occurredAt` + monotonic delivery version in payload |

## Immediate assignment

Single tx: update pointers + audit + outbox. Orchestrator runs post-commit.

## Scheduled assignment

| Phase | Behavior |
|-------|----------|
| Schedule command | tx: create/schedule item row with `validFrom=effectiveAt`; **no** Stripe outbox until execution (optional audit-only outbox `SUBSCRIPTION_PRICE_VERSION_SCHEDULED` without stripe consumer) |
| Job at `effectiveAt` | tx: end prior item, activate replacement, re-run `assertPriceVersionAssignable(assignAt=now)`; if no longer eligible ⇒ 409 `SCHEDULED_ASSIGNMENT_STALE` + operator remediation (no silent skip) |
| Stripe | `SUBSCRIPTION_CHANGED` enqueued **inside** execution tx only |

Publish new catalog version: **does not** migrate subscriptions (OWN-10).

## UI

Eligible version picker; no free-text UUID.

## Historical references

Existing pointers to older ACTIVE/ARCHIVED versions remain valid until operator changes them.