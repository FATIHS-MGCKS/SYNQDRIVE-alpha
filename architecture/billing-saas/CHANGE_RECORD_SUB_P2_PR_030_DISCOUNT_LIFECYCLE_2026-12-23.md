# CHANGE_RECORD — SUB-P2-PR-030 Commercial discount commands and lifecycle

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-030 |
| Phase | PH-C-DISC |
| Date | 2026-12-23 |
| Type | Persisted discount lifecycle, commercial condition history, projection wiring |
| Findings | SUB-F-016, SUB-F-017, SUB-F-018 |
| Owner decisions | OPD-03, OD-CBE-P2-003 |
| Depends | SUB-P2-PR-029 @ `e7a321698` |

## Change

- Prisma: `BillingDiscount` lifecycle columns (`expiredAt`, `lastProjectionRevision`, `commercialBlockActive`, `commercialBlockReason`, `failSafeBlockCharges`); `BillingCommercialConditionHistory` append-only audit.
- `discount-lifecycle.service.ts` + `discount-lifecycle.pure.ts` — flag `DISCOUNT_LIFECYCLE_PERSISTED` (default off); wires `DiscountProjectionCommandPublisher` with tenant-bound emit + idempotent replay verification (IR-029-R1/R2).
- `billing-subscription-admin.service.ts` — transactional discount add/update/end when lifecycle flag on; commercial condition history + lifecycle read helpers.
- `billing.module.ts` — `DiscountLifecycleService` provider.

## Why

SUB-F-017 persisted expiry (not query-time only); CAT-03 / OPD-03 `failSafeBlockCharges` persisted commercial block; SUB-F-018 subscription item scope validation on discount mutations.

## Validation

- `npm test -- --testPathPatterns='discount-lifecycle|discount-projection-command'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only`

## Non-effects

- No Stripe coupon API (STI); **no financial activation** / LIVE claims (`GATE-FINANCIAL-ACTIVATION-CAT-03` remains).
- No `PROGRESS_LEDGER.md` on this feature PR (MOI layer-a fragment only).

## Rollback

Unset `DISCOUNT_LIFECYCLE_PERSISTED`; discounts remain readable; commercial blocks preserved when armed.