# P5-PR1 — account-aware catalog mapping identity

**Date:** 2026-12-10  
**Phase:** P5-PR1  
**Authority:** [`STRIPE_HISTORICAL_MAPPING_AND_READINESS.md`](contracts/STRIPE_HISTORICAL_MAPPING_AND_READINESS.md) (F08)

## Change

- Adds `billing_stripe_catalog_mappings.stripe_account_id` (NOT NULL).
- Replaces uniqueness `(price_version_id, stripe_mode)` with `(price_version_id, stripe_mode, stripe_account_id)` and the same for `stripe_price_id`.
- Backfills existing rows to `UNVERIFIED` (no guessed `acct_*`).
- Introduces `resolvePersistedStripeCatalogAccountId` for fail-closed persistence when Stripe account identity is not verified.

## Non-effects

- No live Stripe API calls; no worker/consumer activation.
- No subscription migration.