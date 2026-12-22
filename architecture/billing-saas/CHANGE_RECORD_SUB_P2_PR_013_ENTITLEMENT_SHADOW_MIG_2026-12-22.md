# CHANGE_RECORD — SUB-P2-PR-013 Entitlement shadow compare and legacy path retirement

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-013 |
| Phase | PH-B-MIG |
| Date | 2026-12-22 |
| Type | Read-only shadow metrics job + migration registry cutover gate |
| Findings | SUB-F-029 (legacy merge path retirement) |
| Depends | SUB-P2-PR-010, SUB-P2-PR-012 @ `922043fdeaa58ce691b8c16bef60e6b754a20d94` |

## Change

- `entitlement-migration.registry.ts`: `ENTITLEMENT_SHADOW_COMPARE` flag, mismatch-rate cutover gate (default 1%), migration product slugs, retired legacy productive-read path inventory.
- New `entitlement-shadow-compare.worker.ts`: scheduled leader-gated job compares bridge vs legacy-guard semantics per org/product (RENTAL, FLEET) and logs mismatch metrics **without** changing effective access.
- `BillingModule` registers the worker (default off until `ENTITLEMENT_SHADOW_COMPARE=true`).

## Why

SUB_P2_MIGRATION_AND_ROLLBACK_PLAN requires shadow compare before bridge cohort cutover; fail-closed when mismatch rate exceeds threshold; legacy `EntitlementResolverService` merge remains analytics-only.

## Validation

- `npm test -- entitlement-shadow-compare.worker.spec.ts entitlement-bridge.service.spec.ts`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs` (layer-a)

## Non-effects

- No Stripe/provider mutations; no production deploy; `ENTITLEMENT_SHADOW_COMPARE` default off.
- No `PROGRESS_LEDGER.md` on this feature PR (MOI fragment only).

## Rollback

Unset `ENTITLEMENT_SHADOW_COMPARE`; retain debug logs for audit. Raise `ENTITLEMENT_BRIDGE_READ_PERCENT` only after shadow metrics clear cutover gate.