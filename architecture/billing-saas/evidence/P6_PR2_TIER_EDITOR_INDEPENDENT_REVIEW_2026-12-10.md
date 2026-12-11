# P6-PR2 tier editor / dirty / delete — independent review

**Date:** 2026-12-10  
**Reviewer:** implementation agent (pre-merge)

## Checks

1. Usage API exposes `deletion.eligible` for UI gating — **PASS** (`pricebook.service.ts`).
2. Dirty guard: `beforeunload` + confirm on version/book/tab navigation — **PASS** (`BillingPricingTab.tsx`).
3. Delete uses HTTP only when `draftDeleteHttp` + eligible — **PASS**.
4. Archive/delete copy distinct; nine `master.billing.pricing.*` locales updated — **PASS**.
5. Contract spec `pricebook-p6-tier-editor.contract.spec.ts` — **PASS** (jest).

## Residual

- Legacy German strings on versions/products/simulation sub-tabs remain for P6-PR4 sweep.