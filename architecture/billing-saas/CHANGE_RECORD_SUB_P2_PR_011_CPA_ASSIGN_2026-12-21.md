# CHANGE_RECORD — SUB-P2-PR-011 Conditional product activation and assign path convergence

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-011 |
| Phase | PH-B-CPA |
| Date | 2026-12-21 |
| Type | Master assign conditional activation + billing/catalog path convergence (flag default off) |
| Findings | SUB-F-002, SUB-F-004 |
| Owner decisions | OD-CBE-P2-002 |
| Acceptance | JA-OBS-003, JA-SC-02, JA-OBS-002 |
| Depends | SUB-P2-PR-010 @ `7c94bf0b96e940bd72d39d38243865cfe18da7ad` |

## Change

- `ProductsService.assignProductForMasterAdmin`: when `CPA_ASSIGN_PATH_UNIFIED=true`, target org-product status follows commercial contract readiness (ACTIVE when billing contract active for product kind; TRIAL = prepared assignment when not). Legacy behavior unchanged when flag off.
- `ProductsService.synchronizeOrganizationProductFromMasterBillingPlan`: single catalog assign entry for Master Billing plan assign convergence.
- `MasterSubscriptionController` `assign-rental` / `assign-fleet`: after lifecycle assign, invokes catalog convergence via `ProductsService` when `CPA_ASSIGN_PATH_UNIFIED=true` (closes HF-012 competing paths).

## Why

OD-CBE-P2-002 separates administrative assignment from productive activation; SUB-F-002 closes unconditional ACTIVE on catalog assign; SUB-F-004 aligns subscription plan assign with catalog assign contracts.

## Validation

- `npm test -- products.service.cpa-assign.spec.ts master-subscription.controller.cpa-assign.spec.ts`
- `bash architecture/scripts/validate-module-registry.sh`

## Non-effects

- `ProductLicenseGuard` unchanged (PR-012); no Pricebook mutation; flag default off; no production deploy.

## Rollback

Set `CPA_ASSIGN_PATH_UNIFIED` unset or not `true`; audit org rows assigned under unified path for TRIAL vs ACTIVE drift.