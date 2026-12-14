# STI-A08 — Discounts, coupons, commercial overrides (provider)

**Baseline:** `e7adf101c` | **Findings:** STI-F004 | **OBS:** OBS-005

## SUB commercial intent (local SSOT)

| Entry | Path | Behavior |
|-------|------|----------|
| `BillingSubscriptionAdminService.addDiscount` | `billing-subscription-admin.service.ts:551-616` | Creates `BillingDiscount` via `MASTER_SUBSCRIPTION_ADD_DISCOUNT`; **no** `stripeCouponId` written |
| `updateDiscount` / remove paths | same service | Local row mutations only (downstream of command handler) |

**Mutation authority:** SUB (master subscription commands). STI does not authorize discount semantics here.

## STI provider attachment (existing coupons only)

| Entry | Path | Behavior |
|-------|------|----------|
| `resolveStripeDiscounts` | `stripe-subscription-orchestrator.service.ts:248-262` | Loads ACTIVE discounts where `stripeCouponId IS NOT NULL` |
| `createStripeSubscription` / `updateStripeSubscription` | lines 394-396, 497-498 | Sets `params.discounts = [{ coupon }]` when coupons present |

## Explicit gaps (STI-F004)

| Capability | Status |
|------------|--------|
| Attach pre-existing Stripe coupon id on local row | **Implemented** (requires manual/external `stripeCouponId`) |
| Create Stripe Coupon from `BillingDiscount` | **Missing** |
| Sync percent/fixed/100%/validTo to Stripe | **Missing** |
| Expiration / renewal behavior in Stripe | **Not projected** — risk assessment only: paid renewal after local `validTo` may charge if Stripe lacks coupon (not production-proven) |
| Classify org as test because of 100% discount | **Out of scope** — commercial classification stays SUB |

## 100% time-limited discount — missing provider path

Required future path (remediation direction only): SUB confirms discount → STI creates/updates Stripe Coupon + subscription discount with `end` aligned to `validTo` → REAL_STRIPE_TEST_MODE proves renewal charge behavior.

## Verification level

**CODE_TRACED**. No Stripe coupon API calls on addDiscount.

## SUB interface requirements

Documented in `STI_P1_SUB_CROSS_WORKSTREAM_HANDOFF.md` § Discounts (`STI-F004`).