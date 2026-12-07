# Stripe billable price parity (OWN-03, F05; closes S-1, S-5)

## Scope of parity

**Base tier schedule alone is insufficient.** Certification requires:

### Layer 1 — Base schedule (tiered Price object)

`billing_scheme=tiered`, `tiers_mode=volume|graduated`, contiguous `up_to` tiers, cents `unit_amount`, interval/currency from book — **no flat entry-tier fallback**.

Test quantities: **every tier boundary** — `minVehicles-1`, `minVehicles`, `maxVehicles`, `maxVehicles+1`, open-ended tier, `quantity=0` (non-billable / guard).

### Layer 2 — Billable line (supported capability boundary)

Trace `billing-price-resolution.service` / `calculateTierPricing` for:

- `tierMode` VOLUME vs GRADUATED
- quantity = billable vehicle count
- rounding to integer cents (half-up)

Compare to Stripe **Invoice.create_preview** (or Subscription simulate) at same quantity, currency, interval, tax behavior flags **documented as in-scope**.

### Layer 3 — Explicitly unsupported (fail closed)

| Capability | Stripe mapping |
|------------|----------------|
| Arbitrary org `BillingOrganizationPriceOverride` | **not** auto-modeled as Stripe coupon unless future owner arms coupon contract |
| Addon items | separate Price per addon catalog mapping — not merged into base tier Price |
| Tax | out of parity v1 unless `tax_rate` ids explicitly mapped (default: compare subtotal excl. tax) |
| Multi-currency | single book currency only |

Unsupported combinations ⇒ `PARITY_NOT_SUPPORTED` — orchestrator fail closed.

### Layer 4 — Subscription discounts

Documented post-base; parity tests cite base layer PASS separately.

## Verification (mandatory)

1. `prices.retrieve` with tiers expanded
2. Structural assert + hash
3. Invoice preview at boundary quantities
4. Persist `lastVerifiedAt`, errors

SDK capabilities verified against pinned `stripe` package + Stripe Prices API tiered recurring docs at P5 implementation time (no live API in P1).

## Null / zero prices

Published null tier prices ⇒ `STRIPE_PARITY_INCOMPLETE`; no external activation.