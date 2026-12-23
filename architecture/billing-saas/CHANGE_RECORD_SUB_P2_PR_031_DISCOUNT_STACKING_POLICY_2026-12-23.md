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

- `backend/src/modules/billing/discount-calculator.ts` — policy registry (empty approved stacks), `validateDiscountStackingMutation`, `resolveDiscountsForStackingPolicy`; flag `DISCOUNT_STACKING_POLICY_ENFORCED` (default off).
- `backend/src/modules/billing/domain/discount-calculator.ts` — applies stacking policy when enforcement flag on.
- `backend/src/modules/billing/discount-lifecycle.service.ts` — command-layer gate on create; replacement via `replacesDiscountId` + `SINGLE_DISCOUNT_REPLACEMENT_V1`.

## Why

SUB-F-019: multiple ACTIVE discounts stacked without Owner-approved policy; unapproved combinations must fail-closed (JA-SC-05 / OBS-005).

## Validation

- `npm test -- --testPathPatterns='discount-calculator|discount-lifecycle'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only`

## Non-effects

- No Stripe API; no financial activation / LIVE claims.
- No `PROGRESS_LEDGER.md` on this feature PR (MOI layer-a fragment only).

## Rollback

Unset `DISCOUNT_STACKING_POLICY_ENFORCED`; stacking mutations remain fail-closed deny when another ACTIVE discount exists in scope.