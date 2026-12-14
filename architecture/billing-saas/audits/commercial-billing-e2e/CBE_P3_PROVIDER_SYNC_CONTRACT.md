# CBE-P3 — Provider sync contract (STI ↔ SUB)

Version: **cbe.provider-sync.v1** (design; not deployed)

## Shared DTOs (contract package location TBD in implementation — `architecture/billing-saas/contracts/`)

| Contract | Producer | Consumer |
|----------|----------|----------|
| `LifecycleCommandRequest` | STI webhook adapter, internal jobs | SUB lifecycle |
| `LifecycleCommandResult` | SUB | STI adapter, outbox |
| `SubscriptionOutboundSyncPayload` | SUB outbox | STI sync listener |
| `DiscountProjectionCommand` | SUB | STI orchestrator |
| `CatalogPublishSyncManifest` | Pricebook release job | STI catalog sync |
| `PaymentMethodMirrorDTO` | STI webhooks | SUB read APIs |
| `InvoiceMirrorDTO` | STI webhooks | SUB/UI |

## Outbox (G-01)

- Event types unchanged semantically; **aggregateId** and payload schema versioned.
- Delivery: existing `billing.primary` / `billing.stripe_catalog.v2` with idempotent consumers.

## Ordering & idempotency

- Per-subscription command sequence number or lockVersion check.
- Webhook `event.id` dedup store (STI).
- Reconciliation job compares Stripe read API vs local mirrors (STI) vs commercial state (SUB).

## Transaction boundaries

| Operation | TX owner |
|-----------|----------|
| Lifecycle + outbox | SUB |
| Stripe API write | STI (after command accepted) |
| Webhook ingest log | STI |
| Apply lifecycle from webhook | SUB (single TX) |

See `CBE_P3_SHARED_INTERFACE_CONTRACTS.md` for ten-facet mapping.