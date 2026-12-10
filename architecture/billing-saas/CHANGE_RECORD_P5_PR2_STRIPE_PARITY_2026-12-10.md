# P5-PR2 — Stripe tiered price parity (mock harness)

**Date:** 2026-12-10  
**Phase:** P5-PR2  
**Authority:** [`STRIPE_PRICE_PARITY.md`](contracts/STRIPE_PRICE_PARITY.md) (F05, OWN-03, G05 partial)

## Change

- Introduces `domain/stripe-price-parity.ts` — tiered Price shape builders, boundary quantity collection, mock preview subtotal parity, unsupported-charge fail-closed gates.
- Adds `stripe-price-parity-preview.harness.ts` for CI-safe base schedule verification.
- Updates `StripeCatalogSyncService` to create and verify **tiered** Stripe Prices (`billing_scheme=tiered`, `tiers_mode` from `tierMode`) instead of flat `unit_amount` entry-tier fallback.
- Registers sandbox matrix scenario `p5-stripe-base-parity` and contract spec `pricebook-p5-stripe-parity.contract.spec.ts`.

## Non-effects

- No live Stripe API in CI; mocks only until OD-P5-STRIPE-TEST.
- No worker/consumer activation; no production deploy.
- STRIPE-RICH-PARITY (addons/discounts/tax combinations) deferred to later P5 evidence when fixtures exist.