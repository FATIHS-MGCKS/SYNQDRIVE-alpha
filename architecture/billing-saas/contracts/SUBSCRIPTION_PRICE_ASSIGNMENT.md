# Subscription price assignment (closes RC-14, S-6; OWN-10)

## Canonical validator

Single function `assertPriceVersionAssignable(priceVersionId, priceBookId, assignAt, context)` used by:

- `selectPriceVersion` (immediate)
- `schedulePriceVersionChange` (future)
- `scheduleBasePlanReplacement`
- internal lifecycle transitions that set `priceVersionId`

### Rules

| Rule | Enforcement |
|------|-------------|
| Not missing | 404 |
| Not DRAFT | 409 `PRICE_VERSION_NOT_ASSIGNABLE` |
| Not ARCHIVED (unless explicit historical read-only attach policy **disabled** for writes) | 409 |
| ACTIVE + published | required |
| Effective window | `effectiveFrom <= assignAt < effectiveTo` (null end OK) |
| Price book alignment | `priceBookId` matches subscription item book unless documented bundle exception |
| Product key | version’s book product matches item role |

**Closes RC-14:** DRAFT assignment is forbidden.

## Immediate vs scheduled

| Mode | Internal DB | Stripe (OWN-10, S-6) |
|------|-------------|----------------------|
| Immediate assign | update item/subscription `priceVersionId` now | enqueue `SUBSCRIPTION_CHANGED` outbox **after commit** with reason `PRICE_VERSION_ASSIGNED` |
| Scheduled change | store `scheduledPriceVersionId` + `effectiveAt` (existing or extended fields) | **no** Stripe call until job fires at `effectiveAt` |
| Publish new catalog version | no subscription row changes | no Stripe subscription migration |

Scheduler job at effective boundary: apply internal pointers → outbox → orchestrator.

## UI contract

Replace free-text UUID with **eligible version picker** filtered by assignAt, product, book; show SCHEDULED/PUBLISHED labels from derived display status.

## Audit and events

| Event | When |
|-------|------|
| Audit `SUBSCRIPTION_PRICE_VERSION_SELECTED` | immediate |
| Audit `SUBSCRIPTION_PRICE_VERSION_SCHEDULED` | scheduled |
| Outbox `SUBSCRIPTION_CHANGED` | after successful commit affecting billable version |
| Outbox `PRICE_VERSION_PUBLISHED` | publish only (catalog sync) — distinct from subscription |

## Historical references

Existing subscriptions may reference older ACTIVE/ARCHIVED versions until operator migrates. Publish does **not** invalidate pointers (OWN-10).