# CHANGE_RECORD — SUB-P2-PR-031 Discount stacking and replacement policy

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-031 |
| Phase | PH-C-DISC |
| Date | 2026-12-23 |
| Type | Fail-closed stacking/replacement policy at command + pricing resolution |
| Findings | SUB-F-019 |
| Owner decisions | OD-CBE-P2-003 |
| Depends | SUB-P2-PR-030 @ `7322928d3` |

## Change

- `backend/src/modules/billing/discount-calculator.ts` — policy registry (empty approved stacks), `validateDiscountStackingMutation`, `resolveDiscountsForStackingPolicy`, `buildDiscountMutationIntent`; flag `DISCOUNT_STACKING_POLICY_ENFORCED` (default off).
- `backend/src/modules/billing/domain/discount-calculator.ts` — when enforcement flag is **on**, pricing collapse runs **after** temporal + item-scope filters.
- `DiscountLifecycleService.enforceStackingPolicyBeforeDiscountCreate` — shared command-layer gate (independent of `DISCOUNT_LIFECYCLE_PERSISTED`).
- `billing-subscription-admin.service.ts` — Master `addDiscount` always uses transactional handler; legacy path (lifecycle flag off) calls the same stacking gate before `prisma.billingDiscount.create`.
- `MasterSubscriptionAddDiscountDto` / controller — optional `replacesDiscountId` for HTTP REPLACE with `SINGLE_DISCOUNT_REPLACEMENT_V1`.

## Semantics (IR-031-B2)

| Concern | Behavior |
|---------|----------|
| Command-layer stacking mutations | **Always fail-closed** when another ACTIVE discount overlaps scope (ADD) unless approved REPLACE invalidates prior. Does **not** depend on `DISCOUNT_STACKING_POLICY_ENFORCED`. |
| `DISCOUNT_STACKING_POLICY_ENFORCED` | Default off. When **on**, only affects **pricing math** (`applyDiscounts` collapse of unapproved stacks). When **off**, legacy multi-discount **calculation** unchanged; mutations still denied per row above. |
| Spec rollback “policy flag off → deny stacking mutations” | Satisfied: mutation deny is always on; flag off does **not** re-open overlapping adds. |

## Why

SUB-F-019: multiple ACTIVE discounts stacked without Owner-approved policy; unapproved combinations must fail-closed (JA-SC-05 / OBS-005).

## Validation

- `npm test -- --testPathPatterns='discount-calculator|discount-lifecycle|billing-subscription-admin'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only`

## Non-effects

- No Stripe API; no financial activation / LIVE claims.
- No `PROGRESS_LEDGER.md` on this feature PR (MOI layer-a fragment only).

## Rollback

Unset `DISCOUNT_STACKING_POLICY_ENFORCED` (pricing collapse off). Command-layer mutation deny remains active (fail-closed posture for overlapping ACTIVE discounts).