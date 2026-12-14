# STI-A04 — Subscription synchronization and provider lifecycle

**Baseline:** `e7adf101c` | **Findings:** STI-F002, STI-F003, STI-F021 (mapper)

## Push path (commercial → Stripe)

1. SUB lifecycle / assign writes `BillingDomainEventOutbox` with `aggregateId` = local `BillingSubscription.id` (e.g. P4 spec `pricebook-p4-assign-outbox.postgres.integration.spec.ts`).
2. `BillingDomainEventOutboxProcessorService` publishes event with `correlationId = aggregateId` (local UUID) (`billing-domain-event-outbox.processor.service.ts:52-58`).
3. `BillingStripeSyncListenerService.handleDomainEvent` reads `payload.subscriptionId` or `correlationId` (`billing-stripe-sync.listener.service.ts:39-58`) → `StripeSubscriptionOrchestratorService.syncOrganizationSubscription`.
4. Orchestrator **always** calls Stripe `subscriptions.create` or `update` when syncable items exist — no short-circuit if Stripe already matches webhook state (`stripe-subscription-orchestrator.service.ts:61-136`).

## Pull path (Stripe → local)

1. `StripeWebhookDispatcherService.handleSubscriptionEvent` → `applyStripeSubscription` then enqueues outbox (`stripe-webhook-dispatcher.service.ts:190-221`).
2. Enqueued `aggregateId` = **Stripe** `subscription.id` (`sub_*`), payload includes `stripeSubscriptionId` but **not** local `subscriptionId`.

## Identity mismatch (STI-F003) — proven code defect

| Step | Identifier used |
|------|-----------------|
| Webhook outbox `aggregateId` | `sub_*` (line 206) |
| Processor `correlationId` | same `sub_*` (processor:56) |
| Listener lookup | `findFirst({ id: subscriptionId })` expects local UUID (`orchestrator.ts:591-597) |

**Failure mode:** `SUBSCRIPTION_NOT_FOUND` → delivery retry → potential **dead_letter** (not a successful sync). **Not** proven infinite Stripe loop.

## Loop risk (STI-F002) — structural, not proven oscillation

Sequence: webhook applies projection → outbox delivers `SUBSCRIPTION_CHANGED` → listener pushes update to Stripe. No `source: webhook` suppression. Second webhook only if Stripe emits `customer.subscription.updated` again.

## Status modeling (STI-F021)

`mapSubscriptionDomainToPrismaBillingStatus` intentionally maps `CANCEL_SCHEDULED` → `BillingStatus.ACTIVE` while domain/display retain `cancel_scheduled` (`stripe-subscription-status.mapper.ts:116-128`).

## Verification level

**CODE_TRACED**. No REAL_STRIPE_TEST_MODE subscription lifecycle run in P1.

## SUB handoff

Commercial lifecycle intent, cancel UX (OBS-001) — SUB; provider sync correctness — STI (this package).