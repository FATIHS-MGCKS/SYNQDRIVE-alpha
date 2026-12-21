# CHANGE_RECORD — SUB-P2-PR-010 EntitlementBridgeService effective decision path

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-010 |
| Phase | PH-B-BRIDGE |
| Date | 2026-12-21 |
| Type | Runtime read path (shadow-first, cohort flag default 0%) |
| Findings | SUB-F-001, SUB-F-003, SUB-F-029 |
| Owner decisions | OD-CBE-P2-001, OD-CBE-P2-002, OD-CBE-P2-005 |
| Acceptance | CAT-03 (partial bridge contract), JA-OBS-002/003, JA-SC-02/03/10 |
| Depends | CBE-GATE-SF1 certified @ `1d96213087b8563201bfdf8141c47f8f0cc2e227` |

## Change

- New `entitlement-bridge.service.ts`: canonical productive-access decision combining billing contract snapshot + ops `OrganizationProduct` overlay; shadow compare vs legacy guard semantics.
- Feature flags: `ENTITLEMENT_BRIDGE_READ_PERCENT` (0–100 cohort), `BILLING_COMMERCIAL_BLOCK` (fail-safe deny).
- `BillingEntitlementResolver.resolveBridgeEffectiveDecision()` facade; lazy `getEntitlementBridge()` composition (Nest provider wiring deferred to PR-012).
- `entitlement-migration.registry.ts`: bridge rollout flags + explicit ban on legacy `EntitlementResolverService` merge for productive access (SUB-F-029).

## Why

Close dual entitlement plane (P0): productive access must require aligned commercial contract + ops assignment per OD-CBE-P2-001; terminal cancel must not grant contract-derived access (SUB-F-003); staged rollout with fail-closed mismatch block per SUB_P2_MIGRATION_AND_ROLLBACK_PLAN.

## Validation

- `npm test -- entitlement-bridge.service.spec.ts billing-entitlement-resolver.service.spec.ts`
- `bash architecture/scripts/validate-module-registry.sh`

## Non-effects

- `ProductLicenseGuard` unchanged (PR-012); no Stripe/provider mutations; flags default off (`ENTITLEMENT_BRIDGE_READ_PERCENT=0`).
- No production deploy.

## Rollback

Set `ENTITLEMENT_BRIDGE_READ_PERCENT=0`; enable `BILLING_COMMERCIAL_BLOCK` if integrity doubt. Mismatch path denies productive access — cannot exceed legacy-without-block grant when planes disagree.