# CHANGE_RECORD — SUB-P2-PR-012 Product guards (Rental + Fleet inventory + expiration)

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-012 |
| Phase | PH-B-GUARD |
| Date | 2026-12-21 |
| Type | Route guard wiring (gradual strict enforcement) |
| Findings | SUB-F-013, SUB-F-014, SUB-F-015 |
| Acceptance | JA-SC-03, SC-03 (T1) |
| Depends | SUB-P2-PR-010 @ `9bd6fa9044e705e7b7afe472db67f3bda3800826` (main tip includes PR-011) |

## Change

- Canonical `ProductLicenseGuard` at `backend/src/modules/products/product-license.guard.ts`; shared path re-exports for existing imports.
- **Legacy path (default):** operational `OrganizationProduct` status + `expiresAt` denial (SUB-F-014).
- **Strict path (`PRODUCT_GUARD_STRICT_MODE=true`):** `BillingEntitlementResolver.resolveBridgeEffectiveDecision()` productive gate (commercial + ops overlay).
- Nest DI: `BillingEntitlementResolverModule` (Prisma-only) wired into `SharedGuardsModule` and `BillingModule` — avoids full billing graph on global guards (AppModule boot).
- Fleet authority boundary inventory under `backend/src/modules/fleet/guards/` (SUB-F-015; zero HTTP controllers until Fleet module ships).
- Feature flag `PRODUCT_GUARD_STRICT_MODE` registered alongside bridge rollout flags.

## Why

Close guard plane gap: productive Rental APIs must respect license term expiry and (when strict) aligned billing contract per OD-CBE-P2-001 / Entitlement Bridge architecture.

## Validation

- `npx jest product-license.guard.spec fleet-product-license.inventory.spec`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs` (layer-a)

## Non-effects

- `PRODUCT_GUARD_STRICT_MODE` default off; legacy path adds expiry only (no billing deny until strict).
- No Stripe/provider mutations; no production deploy; no `PROGRESS_LEDGER.md` edit on this PR.

## Rollback

Unset `PRODUCT_GUARD_STRICT_MODE`; revert guard module if needed. Tenant isolation unchanged — OrgScopingGuard remains mandatory on licensed controllers.