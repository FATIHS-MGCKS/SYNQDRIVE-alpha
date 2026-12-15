# CBE-P3 — Discount and pricing architecture

**Decisions:** OD-003, OD-006

## Authorities

| Layer | Owner |
|-------|--------|
| Pricebook definitions | Pricebook (unchanged admitted plan) |
| Commercial discount intent | SUB `BillingDiscount` + commands |
| Stripe Coupon / Subscription discount | STI projection |
| Charge execution | Stripe |

## Lifecycle (OD-003)

States: `DRAFT → ACTIVE → MODIFIED → REMOVED | EXPIRED` with explicit commands for each transition.

Each transition:

1. SUB validates against Pricebook + contract rules.
2. **Financial preview** (amount at next invoice) before enabling charge-producing ACTIVE.
3. STI projection job/command with mapped Stripe objects.
4. On projection failure: **fail-safe** — block activation or block renewal charge until reconciled (no silent full-price charge).

## Stripe mapping (validated, documented limits)

| Commercial | Stripe mapping | Limitation flag |
|------------|----------------|-----------------|
| % org discount | Coupon percent | Item-specific may need multiple coupons |
| Fixed amount | Coupon amount_off | Currency match |
| 100% time-limited | Coupon + duration | Test Mode mandatory JA |
| Indefinite | Coupon `duration=forever` | Review per product |
| Item-specific | `applies_to` / multiple discounts | Document unsupported combos |

Unauthorized external discount drift → reconciliation alerts (STI read, SUB classifies commercial impact).

## 100% temporary scenario (end-to-end)

1. MA creates org discount (SUB) with validity window.
2. Activate on active contract → STI attaches coupon.
3. Renewal before expiry: $0 invoice (T3).
4. After expiry: paid renewal protected by preview + sync gate.
5. Bridge treats as **valid commercial contract** throughout (OD-002).

## Catalog sync (OD-006)

- Trigger: Pricebook **published** price release event only.
- STI creates immutable Stripe Prices; maps `pricebookPriceId ↔ stripePriceId`.
- No draft sync; consumer flag activation **not** in STI/SUB scope without Owner auth.