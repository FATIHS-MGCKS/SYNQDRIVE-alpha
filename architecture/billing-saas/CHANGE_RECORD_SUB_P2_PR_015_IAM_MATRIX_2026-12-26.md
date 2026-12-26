# CHANGE_RECORD — SUB-P2-PR-015 Billing financial permission enforcement matrix

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-015 |
| Phase | PH-B-IAM |
| Date | 2026-12-26 |
| Type | Canonical billing financial IAM slug matrix + controller metadata |
| Owner decisions | OD-CBE-P2-007 (granular financial IAM — enforce on existing engine) |
| Depends | CBE-GATE-SF1 @ `3e12d6343e8d39ae186fbf733e68ae15bf0d3e9e` |

## Change

- `backend/src/modules/billing/billing-permission.matrix.ts` — slug registry, fail-closed resolver, route bindings, `@RequireBillingFinancialPermission`.
- `backend/src/modules/billing/billing-financial-permission.guard.ts` — `BillingFinancialPermissionGuard` reads slug metadata on the HTTP request path (unknown/missing slug deny; delegate pricebook deny).
- Wired guard + slug metadata on `billing.controller.ts`, `master-subscription.controller.ts`, `stripe-catalog-mapping.controller.ts`; provider in `billing.module.ts`.
- `billing.permissions.matrix.spec.ts` — metadata alignment plus guard request-path denial tests (IR-015-B1/B2).

## Why

SUB-P2-PR-015 / CBE-INV-0002 / CBE-INV-0035 — document and regression-test master vs tenant financial IAM without a parallel permission engine.

## Validation

- `npm test -- billing.permissions.matrix`
- `npm test -- billing.controller.security.characterization master-subscription.controller.security`

## Non-effects

- CAT-03: no Stripe execution or financial activation; metadata and tests only.
- No new membership grants or platform permission catalog migrations (slug definitions remain Users & Invites authority).
- No production deploy.

## Rollback

Revert matrix module and controller decorators; existing `PermissionsGuard` / `MasterBillingGuard` behavior unchanged when metadata absent.