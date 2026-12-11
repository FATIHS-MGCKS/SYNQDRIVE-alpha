# P6-PR4 — Pricing tab i18n sweep + Playwright matrix

**Date:** 2026-12-11  
**Phase:** P6-PR4  

## Change

- Localized remaining Master Admin **pricing** sub-tabs (products, versions, simulation, stripe table labels, tier issues, create pricebook).
- `master-pricing.utils` label helpers → translation keys; nine-locale extension dictionaries.
- Playwright: `billing-pricebook-p6-pricing.spec.ts`, `billing-pricebook-p6-a11y.spec.ts` (desktop Chromium, mobile Chromium, iPhone WebKit); CI job on vehicle-detail workflow.
- Progress ledger: P6-PR3 **MERGED** attestation (#2610).

## Non-effects

- Master Billing section chrome (overview/subscriptions) German strings unchanged.
- No deploy; no Dashboard KPI.