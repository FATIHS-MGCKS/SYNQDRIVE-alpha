# CHANGE_RECORD — SUB-P2-PR-029 Discount projection command foundation

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-029 |
| Phase | PH-C-DISC |
| Date | 2026-12-23 (retroactive documentation; merged [#2896](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2896) @ `e7a321698`) |
| Type | CBE `cbe.discount-projection.v1` producer + revision semantics (flag-off default) |
| Findings | SUB-F-016, SUB-F-017 (foundation) |
| Depends | SUB-P2-PR-001, CBE-GATE-SF1 |

## Change

- `backend/src/modules/billing/domain/discount-projection-command.ts` — publisher, tenant scope assertion, monotonic revision checks, commercial block gate.
- CBE schema/fixture sync; `BillingEventPublisher.discountProjectionCommandPublisher()` factory.
- Flag `DISCOUNT_PROJECTION_COMMAND_EMIT` default off.

## Why

Emit atomic discount projection commands for STI-P2-PR-010 without Stripe coupon API in SUB.

## Validation

- Jest `discount-projection-command.spec.ts`
- `bash architecture/scripts/validate-module-registry.sh`

## Non-effects

- No production deploy; no PR-030 persisted lifecycle; caller wiring hardening deferred to SUB-P2-PR-030.

## Rollback

Unset `DISCOUNT_PROJECTION_COMMAND_EMIT`; retain `BILLING_COMMERCIAL_BLOCK` fail-safe when armed.