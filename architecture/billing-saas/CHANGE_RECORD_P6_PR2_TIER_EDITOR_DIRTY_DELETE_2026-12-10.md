# P6-PR2 — Tier editor polish, dirty guards, delete/archive UX

**Date:** 2026-12-10  
**Phase:** P6-PR2  
**Authority:** [`FRONTEND_AND_I18N_TARGET.md`](contracts/FRONTEND_AND_I18N_TARGET.md)

## Change

- `GET .../price-versions/:id/usage` returns `deletion.eligible` (+ commercial reference count/reason) aligned with draft delete admission (RC-15).
- Master Admin pricing: `beforeunload` + in-app confirm when navigating away from a dirty draft (version, pricebook, sub-tab).
- Tier editor: tier mode in dirty model; sticky min column + ≥44px touch targets on tier inputs/actions.
- Delete draft: visible when `deletion.eligible` and `draftDeleteHttp`; confirm dialog; `DELETE .../price-versions/:id`.
- Archive draft: confirm dialog with distinct copy (nine locales).
- `loadDetail` no longer falls back to newest DRAFT when the prior selection disappears.

## Non-effects

- Stripe sub-tab scheduling UX (P6-PR3); Playwright matrix (P6-PR4).
- No production deploy. No Dashboard KPI work.