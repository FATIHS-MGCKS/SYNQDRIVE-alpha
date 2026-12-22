# CHANGE_RECORD — SUB-P2-PR-014 Trial semantics alignment across resolver and guards

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-014 |
| Phase | PH-B-BRIDGE |
| Date | 2026-12-22 |
| Type | Canonical trial/productive commercial policy + billing snapshot fields |
| Findings | SUB-F-013 |
| Owner decisions | OD-CBE-P2-001, OD-CBE-P2-002 |
| Depends | SUB-P2-PR-010 @ `0957acae4ac25cc1e826cff3b69a61a1e81b38f0` |

## Change

- New `backend/src/core/entitlements/` — shared ops + commercial trial policy (`commercial-trial-policy.ts`, `ops-entitlement-policy.ts`).
- `billing-entitlements.ts`: trial clock expiry (no auto-paid conversion), snapshot fields `trialEndsAt`, `inCommercialTrial`, `grantsProductiveCommercialAccess`.
- `entitlement-bridge.service.ts`: productive bridge requires `grantsProductiveCommercialAccess` (TRIALING → deny productive).
- `products.service.ts` CPA assign: `resolveOrganizationProductStatusFromBillingSnapshot` maps billing TRIALING → `OrgProductStatus.TRIAL`.
- `entitlements-policy.ts`: re-export from core (no behavior change).

## Why

SUB-F-013 — billing TRIALING, `core.entitlements.v1` TRIAL capabilities, and ACTIVE-only `ProductLicenseGuard` used inconsistent productive vs prepared semantics.

## Validation

- `npm test -- --testPathPatterns='commercial-trial-policy|billing-entitlements|entitlement-bridge|products.service.cpa-assign|entitlements-policy'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs` (layer-a)

## Non-effects

- No Stripe/provider mutations; no production deploy; guard strict mode default unchanged.
- No `PROGRESS_LEDGER.md` on this feature PR (MOI fragment only).

## Rollback

Revert resolver trial fields and core policy module; restore inline `entitlements-policy.ts` if needed.