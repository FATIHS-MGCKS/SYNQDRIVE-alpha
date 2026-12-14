# SUB P1 — Discounts and contract conditions audit (SUB-A05)

## Implemented

- `BillingDiscount` model with PERCENTAGE (1–10000 bps = 100%) and FIXED; `validFrom`/`validTo`; subscription or item scope.
- Master APIs: POST/PATCH/END under `.../subscription/discounts` with command inbox + MFA.
- Calculation via `DiscountResolverService` + `applyDiscounts` in preview and usage snapshots.
- Legacy parallel: `BillingOrganizationPriceOverride` for unit/minimum phases.
- MA UI: `BillingOrgDetailDrawer` discount form (reason, percent ≤100, optional end).

## Missing vs owner acceptance (100% time-limited org discount)

| Requirement | Status |
|-------------|--------|
| Persist 100% for window | **Supported** in DB/API |
| Owner-operable MA UX | **Partial** (drawer; preview gap noted in UI copy) |
| Stripe invoice parity at 0€ | **Gap** — no auto coupon (SUB-F-016) |
| Auto status at expiry | **Gap** — query-time only (SUB-F-017) |
| Replace/stacking policy | **Gap** (SUB-F-019) |
| Without altering commercial classification / Stripe env / pricebook defs | **Satisfied** — discount is subscription-scoped |

**100% must not** silently change Stripe environment or pricebook — **holds** for current implementation (local math only unless manual `stripeCouponId`).

`INDIVIDUAL_DISCOUNT_SUPPORT_VERDICT`: **PARTIAL**  
`TIME_LIMITED_DISCOUNT_SUPPORT_VERDICT`: **PARTIAL** (validTo honored in resolver)  
`DISCOUNT_100_PERCENT_SUPPORT_VERDICT`: **PARTIAL** (local commercial math yes; E2E billing + Stripe sync no)