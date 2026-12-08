# Subscription price assignment (closes RC-14, S-6; OWN-10) — F03 transactional outbox

## Canonical validator

`assertPriceVersionAssignable(priceVersionId, priceBookId, assignAt, context)` — used by all assignment paths.

DRAFT / ineligible / outside window ⇒ 409 `PRICE_VERSION_NOT_ASSIGNABLE`.

## Transactional outbox (F03 — corrects prior “after commit” wording)

All subscription mutations that change billable `priceVersionId` (immediate or at scheduled execution) MUST in **one database transaction**:

1. Begin Serializable; lock subscription (`FOR UPDATE`) + items as needed
2. Lock target version `FOR KEY SHARE` (no advisory book lock) and revalidate assignable at `assignAt`
3. Persist subscription/item rows + audit
4. `BillingDomainEventOutboxService.enqueue(tx, { eventType: SUBSCRIPTION_CHANGED, ... })`

**Dispatch** to Stripe/orchestrator occurs only **after** commit via existing outbox processor — never enqueue outside the mutation transaction.

### Idempotency and recovery

| Concern | Rule |
|---------|------|
| Idempotency key | stable per mutation intent e.g. `sub-price-version:{subscriptionId}:{itemId}:{targetVersionId}:{assignAt}` |
| Duplicate delivery | consumer idempotent via key + Stripe idempotency |
| Crash after commit | outbox retries |
| Ordering | increment subscription `lock_version` in mutation tx; payload carries `subscriptionRevision`; consumer processes revisions monotonically and no-ops duplicates |

## Immediate assignment

Single tx: update pointers + audit + outbox. Orchestrator runs post-commit.

## Scheduled assignment

| Phase | Behavior |
|-------|----------|
| Schedule command | tx: create/schedule item row with `validFrom=effectiveAt`; **no** Stripe outbox until execution (optional audit-only outbox `SUBSCRIPTION_PRICE_VERSION_SCHEDULED` without stripe consumer) |
| Job at `effectiveAt` | tx: lock command/subscription/target, re-run `assertPriceVersionAssignable(assignAt=effectiveAt)`; if no longer eligible, do not mutate billable rows and do not enqueue Stripe sync; atomically mark the durable command `FAILED` with `errorCode=SCHEDULED_ASSIGNMENT_STALE` + audit. Operator must explicitly cancel/reselect. API/read model exposes 409 `SCHEDULED_ASSIGNMENT_STALE`; no silent skip or automatic fallback |
| Stripe | `SUBSCRIPTION_CHANGED` enqueued **inside** execution tx only |

Publish new catalog version: **does not** migrate subscriptions (OWN-10).

## UI

Eligible version picker; no free-text UUID.

## Historical references

Existing pointers to older ACTIVE/ARCHIVED versions remain valid until operator changes them.