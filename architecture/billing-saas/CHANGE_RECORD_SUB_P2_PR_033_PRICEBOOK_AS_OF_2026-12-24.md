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

## Merge attestation (post-merge)

| Field | Value |
|-------|-------|
| PR | [#2908](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2908) |
| Merge commit | `e8d2c44c6c1a9d295ad61d2bc3a50e647cbbc2d3` |
| Certified PR HEAD | `d5a5f6ef3600116a19d0a16459ca3c892e59d5a5` |
| Merged at (UTC) | `2026-12-24T11:27:57Z` |
| §7.2 independent review | **PASS** (Project store `SUB_P2_PR_033_INDEPENDENT_REVIEW_d5a5f6ef_2026-12-24.md`; reviewer `bc-d0e32aa2-0aae-525c-945b-355fb4b57f1d`, grok-4.7; implementer `bc-cafb693d-fed0-5634-b4c3-04a35b0f92f6`; §30.12 grandfathered — #2908 certified HEAD unchanged) |
| MOI OPEN fragment (frozen) | `b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e` |
| MOI MERGED fragment | `d5e6f7a8-b9c0-4d1e-8f2a-3b4c5d6e7f89` |