# CHANGE_RECORD — SUB-P2-PR-033 Pricebook resolver as-of consistency

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-033 |
| Phase | PH-C-PRICE |
| Date | 2026-12-24 |
| Type | Pricing resolver ↔ billable-vehicle temporal base-item alignment |
| Findings | SUB-F-020 |
| Owner decisions | OD-CBE-P2-006 |
| Acceptance | JA-SC-19, JA-OBS-004, JA-SC-20 (T1) |
| Depends | CBE-GATE-SF1 certified (SUB-P2-PR-005 on `main`) |

## Change

- `backend/src/modules/billing/domain/billing-base-subscription-item-as-of.ts` — export `priceBookId` / `priceVersionId` on `BaseSubscriptionItemAt`; `isPricebookResolverV2Enabled()` (`PRICEBOOK_RESOLVER_V2` default off).
- `backend/src/modules/billing/resolvers/pricing-resolver.service.ts` — when flag on, single `resolveBaseSubscriptionItemAsOf` pass anchors subscription + base-item pointers (same authority as billable-vehicle / registry quantity); legacy ACTIVE/TRIALING `findFirst` path unchanged when flag off.

## Why

SUB-F-020: pricing resolver base-item selection (status + latest `validFrom`) diverged from event-time billable policy (`validFrom`/`validTo`, subscription window, `createdAt` seal). Historical contract pricing (JA-SC-20) and pricebook window transitions (JA-SC-19) require aligned as-of consumption.

## Validation

- `npm test -- --testPathPatterns='pricing-resolver.service|billing-base-subscription-item-as-of'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only`

## Non-effects

- CAT-03: no financial activation, Stripe execution, or production migration deploy.
- Pricebook CRUD and OPD-04 production catalog arm untouched (explicit exclusion).
- OPD-05 KPI formulas untouched.

## Rollback

Unset `PRICEBOOK_RESOLVER_V2` → legacy subscription-item `findFirst` path.