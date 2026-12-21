# CHANGE_RECORD — SUB-P2-PR-004 subscription-changed outbox (UUID aggregateId)

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-004 |
| Phase | PH-A-OUTBOX |
| Date | 2026-12-21 |
| Type | Runtime producer (feature-flagged, default off) |
| Findings | SUB-F-006 (outbox aggregateId / lifecycle alignment — producer slice) |
| Owner decisions | OD-CBE-P2-005 |
| Acceptance | CAT-02 (partial), JA-SC-17, JA-SC-18 (producer attestation) |

## Change

- Domain helpers in `billing-outbox.ts`: UUID-only `aggregateId` guard (rejects `sub_*`), CBE `cbe.outbox.subscription-changed.v1` payload builder, `BILLING_OUTBOX_UUID_AGGREGATE_ID` flag resolver.
- New `SubscriptionChangedOutboxPublisher`: atomic outbox insert in caller transaction with sealed CBE payload and billing subscription UUID as `aggregateId`.
- `BillingEventPublisher.subscriptionChangedOutbox()` factory for lifecycle/price-assignment wiring (follow-up PRs).

## Why

CAT-01 / OD-CBE-P2-005: STI sync listener must key on `billingSubscriptionId` UUID — never Stripe `sub_*` in outbox `aggregateId`. Webhook echo-loop fields (`skipOutboundSync` on `WEBHOOK` origin) per shared contract.

## Validation

- `npm test -- billing-outbox.spec.ts subscription-changed.publisher.spec.ts billing-event.publisher.spec.ts`
- `bash architecture/scripts/validate-module-registry.sh`

## Non-effects

- Stripe webhook dispatcher still writes legacy outbox rows until consumer wiring replaces paths (STI owned listener unchanged).
- No production deploy; flag default off.

## Rollback

Unset `BILLING_OUTBOX_UUID_AGGREGATE_ID`. Do **not** re-enable Stripe `sub_*` aggregate emission.