# STI-P2-PR-003 — SF1 sync (webhook lifecycle adapter)

**Date:** 2026-12-21  
**Phase:** PH-SF1-SYNC  
**Predicates:** STI-P2-PR-002 @ `a372524c`; SUB-P2-PR-001 @ `dbd2e8a33`; SUB-P2-PR-002 @ `6a332e233` (MILESTONE-SUB-LIFECYCLE-INGRESS per combined graph)

## Deliverables

| Finding | Implementation |
|---------|----------------|
| STI-F002 | `shouldSkipOutboundStripeSyncForLifecyclePayload` + sync listener origin guard; webhook outbox sets `skipOutboundSync` / `eventOrigin=WEBHOOK` |
| STI-F003 | Webhook subscription outbox `aggregateId` → billing UUID via `resolveSubscriptionChangedOutboxAggregateId`; listener uses `resolveOutboundSyncBillingSubscriptionId` |
| STI-F009 | Verified existing `stripeMode` persist on `ensureCustomerForOrganization` / `applyStripeSubscription` (characterization test) |
| STI-F021 | `buildStripeSubscriptionDisplayContract`; webhook outbox + lifecycle `providerFinancialFacts` expose `domainStatus` / `displayState` |

## Runtime flags

- `STRIPE_WEBHOOK_LIFECYCLE_ADAPTER_ENABLED` — default **false**; when true, subscription webhooks call `SubscriptionLifecycleService.ingestLifecycleCommand` (no direct `applyStripeSubscription` on that path).

## Rollback

Disable `STRIPE_WEBHOOK_LIFECYCLE_ADAPTER_ENABLED`; legacy webhook apply path remains when flag is off.