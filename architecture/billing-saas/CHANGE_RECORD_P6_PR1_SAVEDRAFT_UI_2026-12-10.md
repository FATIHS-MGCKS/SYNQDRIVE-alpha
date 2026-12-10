# P6-PR1 — Master Admin composite SaveDraft UI

**Date:** 2026-12-10  
**Phase:** P6-PR1  
**Authority:** [`SAVE_DRAFT_AND_DUPLICATION.md`](contracts/SAVE_DRAFT_AND_DUPLICATION.md), [`FRONTEND_AND_I18N_TARGET.md`](contracts/FRONTEND_AND_I18N_TARGET.md)

## Change

- `GET /admin/billing/pricebooks/mutation-capabilities` — advertises `compositeSaveDraft`, `draftDeleteHttp`, `lockVersionRequired`.
- Master Admin `BillingPricingTab` uses single `PUT .../price-versions/:id/draft` with `lockVersion`, metadata, tiers; no sequential PATCH/`PUT tiers` on save.
- Handles `428 DRAFT_REVISION_REQUIRED` (reload) and `409 STALE_DRAFT_REVISION` (server snapshot merge notice).
- `DuplicatePublished` uses `POST .../duplicate` instead of create + tier copy chain.
- Preserves selected version across `loadDetail` refresh (RC-1 partial).
- Nine-locale keys under `master.billing.pricing.*` for new save/draft copy.

## Non-effects

- No Playwright matrix (P6-PR4); remaining pricing tab German legacy strings unchanged this PR.
- Delete-draft UX still gated on `draftDeleteHttp` in a later PR.
- No production deploy.