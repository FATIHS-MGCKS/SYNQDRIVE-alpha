# Stripe billable price parity (OWN-03, F05; closes S-1, S-5)

## Scope of parity

**Base tier schedule alone is insufficient.** Certification requires:

### Layer 1 — Base schedule (tiered Price object)

`billing_scheme=tiered`, `tiers_mode=volume|graduated`, contiguous `up_to` tiers, cents `unit_amount`, interval/currency from book — **no flat entry-tier fallback**.

Test quantities: **every tier boundary** — `minVehicles-1`, `minVehicles`, `maxVehicles`, `maxVehicles+1`, open-ended tier, `quantity=0` (non-billable / guard).

### Layer 2 — Billable line and complete charge configuration

Trace `billing-price-resolution.service` / `calculateTierPricing` for:

- `tierMode` VOLUME vs GRADUATED
- quantity = billable vehicle count
- rounding to integer cents (half-up)

Compare to Stripe `Invoice.create_preview` at the same quantity, currency, interval, line set, discounts and tax configuration.

### Layer 3 — Binding P5 capability matrix (G05)

P5 cannot pass by silently declaring every richer charge unsupported. The capability state
is fixed here:

| Capability | P5 state | Mandatory representation/parity | Fail-closed condition |
|------------|----------|---------------------------------|-----------------------|
| Base VOLUME and GRADUATED recurring tier schedules | `SUPPORTED_P5_REQUIRED` | retrieved same-account/mode tiered Price and previews at every boundary | any structural/amount mismatch |
| Addon subscription items | `SUPPORTED_P5_REQUIRED_WHEN_PRESENT` | each addon has a verified same-account/mode Price; combined preview matches every base/addon line and total | any addon lacks mapping or parity |
| Subscription discount with persisted Stripe coupon/promotion id | `SUPPORTED_P5_REQUIRED_WHEN_PRESENT` | retrieve same-account/mode provider object; preview discount and total match | missing/drifted mapping or amount |
| Local discount without provider mapping | `UNSUPPORTED_P5` | none | reject external sync with `PARITY_NOT_SUPPORTED` |
| Organization override | `UNSUPPORTED_P5` | no coupon inference or synthetic provider representation | reject external sync |
| Tax-bearing charge | `SUPPORTED_P5_REQUIRED_WHEN_PRESENT` | explicit tax-rate or automatic-tax contract; preview tax, lines and total match | missing tax contract or amount mismatch |
| Zero-tax charge | `SUPPORTED_P5_REQUIRED` | preview explicitly proves zero tax and complete total | unknown/implicit tax state |
| Multi-currency charge | `UNSUPPORTED_P5` | all lines/mappings must use the one book currency | reject external sync |

Subtotal-only comparison is sufficient **only** when the charge has no addons, discounts, overrides or tax. It is not parity evidence for a richer charge.

P1R inventories which required-when-present capabilities exist in production. P5 exit
requires evidence for every present supported capability; unsupported representations fail
before any provider mutation. OWN-03 therefore certifies the complete supported invoice,
not merely the base tier schedule.

Stripe Node SDK `17.7.0` and official API documentation confirm tiered Prices and invoice previews; implementation re-verifies pinned SDK/API version at P5.

## Verification (mandatory)

1. `prices.retrieve` with tiers expanded
2. Structural assert + hash
3. Invoice preview at every boundary and for every present `SUPPORTED_P5_REQUIRED*`
   billable combination
4. Assert subtotal, discounts, tax, each addon/base line, currency and grand total
5. Persist `lastVerifiedAt`, account id, mode, parity capability fingerprint and errors

SDK capabilities verified against pinned `stripe` package + Stripe Prices API tiered recurring docs at P5 implementation time (no live API in P1).

## Null / zero prices

Published null tier prices ⇒ `STRIPE_PARITY_INCOMPLETE`; no external activation.