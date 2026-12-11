# P6-PR3 scheduling + Stripe UX — independent review

**Date:** 2026-12-11

## Checks

1. Publish sends optional `effectiveFrom`; modal shows transition copy — **PASS**
2. Scheduled cancel uses confirm + `cancelScheduledPriceVersion` — **PASS**
3. Stripe tab: runtime banner, mapping chips, retry on FAILED, DRAFT/cross-mode guards — **PASS**
4. Sub-tab label **Catalog sync** — **PASS**
5. Nine locales updated for new keys — **PASS**
6. Contract `pricebook-p6-scheduling-stripe.contract.spec.ts` — **PASS** (jest)

## Residual

- Versions/simulation tab legacy German strings remain for P6-PR4 sweep.