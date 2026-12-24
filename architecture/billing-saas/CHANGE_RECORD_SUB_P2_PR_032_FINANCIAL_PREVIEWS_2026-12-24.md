# CHANGE_RECORD — SUB-P2-PR-032 Financial previews for contract and discount changes

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-032 |
| Phase | PH-C-DISC |
| Date | 2026-12-24 |
| Type | Read-only financial preview on pricing resolver (contract + discount deltas) |
| Findings | SUB-F-016 |
| Owner decisions | OPD-03, OD-CBE-P2-003 |
| Acceptance | JA-OBS-005, JA-SC-04, CAT-03 |
| Depends | SUB-P2-PR-030, SUB-P2-PR-031; base main @ `d8bec9330` |

## Change

- `backend/src/modules/billing/resolvers/pricing-resolver.service.ts` — `previewFinancialChange` structured JSON preview; `FinancialChangePreview` types; refactored `resolveItemPricingFromAssignment` for proposed contract overrides; CAT-03 attestation fields (`mutating: false`, `providerWrites: 'NONE'`, `financialActivation: 'NONE'`).
- `billing-subscription-admin.service.ts` / `master-subscription.controller.ts` / `dto/master-subscription.dto.ts` — Master `POST .../subscription/preview` wires org-scoped `DiscountResolver` + `previewFinancialChange`; accepts `proposedDiscount`; fixes proposed `priceVersionId` pricing.
- `frontend/src/master/components/billing/CommercialPreviewPanel.tsx` — operator financial delta table; integrated in contract + discount Master flows; 9-locale i18n keys `master.productCommercial.commercialPreview.*`.

## Why

SUB-F-016 / JA-OBS-005: Master commercial flows need amount-at-next-invoice preview before charge-producing activation; local computation without Stripe coupon provisioning (STI remains separate).

## Validation

- `npm test -- --testPathPatterns='pricing-resolver'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only`

## Non-effects

- No Stripe API; no coupon provisioning; no financial activation / LIVE claims (`GATE-FINANCIAL-ACTIVATION-CAT-03` unchanged).
- No Stripe coupon provisioning or financial activation.
- No `PROGRESS_LEDGER.md` on this feature PR (MOI layer-a fragment only).

## Rollback

Revert resolver preview methods; consumers degrade to descriptive-only client copy (`previewServerGap`).