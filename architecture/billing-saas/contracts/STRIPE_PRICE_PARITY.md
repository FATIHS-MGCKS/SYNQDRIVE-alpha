# Stripe price parity (OWN-03, OWN-08; closes S-1)

## Requirement

For every **published** `BillingPriceVersion` with `tierMode ∈ {VOLUME, GRADUATED}`:

SynqDrive `calculateTierPricing` at quantity `q` MUST equal Stripe invoice preview logic using the mapped Stripe Price at quantity `q` for:

- same currency (minor units)
- same billing interval
- same tier boundaries (`minVehicles`/`maxVehicles` mapped to Stripe `up_to`, open-ended final tier uses `up_to: inf`)
- same rounding (integer cents; bankers rounding disabled — half-up to cent)

## Stripe representation (installed SDK: `stripe` npm, Prices API)

**Required shape:**

```text
billing_scheme = tiered
tiers_mode = volume | graduated  (maps 1:1 from BillingTierMode)
recurring.interval = month|year from BillingPriceBook.interval
currency = lower(book.currency)
tiers[]: { up_to, unit_amount } with unit_amount in cents per tier unit
```

**Prohibited (closes S-1):**

- `billing_scheme = per_unit` with single `unit_amount` derived from entry tier for multi-tier schedules
- Silent truncation to first tier

## Transformation contract

Function `mapBillingTiersToStripeTiers(tiers: BillingPriceTier[], mode: BillingTierMode)`:

1. Sort by `sortOrder`, `minVehicles`.
2. Assert contiguous coverage from 1..∞ per existing `validateTiersNoOverlap`.
3. Map each tier to Stripe tier with `up_to = maxVehicles ?? 'inf'`.
4. `unit_amount` = `unitPriceCents` (reject null unless version published with `allowUnpriced` **and** parity marked degraded — see below).

## Missing / zero prices

| Case | Behavior |
|------|----------|
| Null unit price on draft | publish blocked unless `allowUnpriced` |
| Null on published with allowUnpriced | Stripe sync **fail closed** (409 `STRIPE_PARITY_INCOMPLETE`) — external billing not activated |
| Zero cent tier | allowed if product policy allows; Stripe `unit_amount=0` |

## Overrides and addons

Org price overrides and subscription discounts apply **after** base tier schedule (document in resolver); Stripe coupons/discounts mirrored separately by orchestrator — parity tests focus on base schedule equivalence.

## Verification (closes S-5)

`validateStripeCatalogMapping` MUST:

1. `prices.retrieve` + expand `tiers` / `product`
2. Recompute expected Stripe tier JSON from local version
3. Compare provider object to local (not metadata-only)
4. Persist `lastVerifiedAt`, `lastStripeObjectHash`, structured errors

## Fail closed

If canonical local price cannot be represented faithfully on Stripe → mapping status `PARITY_FAILED`; orchestrator MUST NOT use mapping for new charges.