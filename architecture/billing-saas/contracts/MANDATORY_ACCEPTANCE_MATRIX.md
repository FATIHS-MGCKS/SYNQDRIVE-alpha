# Mandatory acceptance matrix (certification)

Inherited from P0 audit + P1 contract. All rows MUST PASS at P7.

## UI (Playwright: desktop-1280, mobile-375, webkit-iphone-13)

- [ ] A: older draft save preserves selection
- [ ] B: tier mode change does not discard unsaved without confirm
- [ ] C: API errors visible (no silent 500)
- [ ] D: metadata edit + delete when eligible
- [ ] E: archive/delete confirm
- [ ] F: version switch dirty guard
- [ ] G: publish sends correct `effectiveFrom`
- [ ] H: LIVE hidden when runtime TEST
- [ ] I: English locale shows translated pricing strings

## Backend disposable PostgreSQL

- [ ] PR2543 supersede 7/7 preserved
- [ ] RC-8 interleave publish/replace — never invalid ACTIVE
- [ ] Concurrent draft version numbers unique
- [ ] Delete draft with reference — 409
- [ ] Trigger blocks mutate archived published tier
- [ ] selectPriceVersion DRAFT — 409

## Stripe (TEST sandbox)

- [ ] Tiered price object matches local simulation across 3 quantities
- [ ] validateMapping retrieves Stripe tiers
- [ ] Publish enqueues catalog sync; idempotent retry
- [ ] Scheduled subscription change does not sync Stripe before effectiveAt

## Security

- [ ] Pricebook routes reject non-MASTER_ADMIN
- [ ] MFA step-up enforced on billing mutations (integration test harness)

## i18n

- [ ] `npm run i18n:check` passes with new keys in all 9 locales