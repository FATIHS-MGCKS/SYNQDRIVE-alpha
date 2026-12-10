# P5-PR3 — protocol-v2 Stripe catalog consumer (default off)

**Date:** 2026-12-10  
**Phase:** P5-PR3  
**Authority:** execution plan §4 P5-PR3; WORKER-PROTOCOL

## Change

- Adds `billing.stripe_catalog.v2` outbox consumer (processor + scheduler worker) for `billing.price_version.published` payload-v2 events.
- Reuses `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` (default **off**); worker no-ops unless `true`.
- Introduces `resolveStripeCatalogExternalTarget` with attested-account gate (rejects fixture/unverified ids).
- `StripeCatalogSyncService.syncPriceVersion` invoked only when publish payload records `externalTarget.kind=STRIPE`.
- Blocks `deactivateMapping` when direct `billing_subscriptions.price_version_id` references exist.

## Non-effects

- No production worker activation; no deploy script arms consumer flag.
- Mock/local Stripe only in unit tests; no live API requirement in CI.