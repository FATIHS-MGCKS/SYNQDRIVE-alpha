# P6-PR3 — Scheduling + Stripe catalog sync UX

**Date:** 2026-12-11  
**Phase:** P6-PR3  
**Authority:** [`FRONTEND_AND_I18N_TARGET.md`](contracts/FRONTEND_AND_I18N_TARGET.md)

## Change

- **RC-6 / F07:** `BillingPublishModal` uses `FormDialog`, locale-aware transition preview, optional scheduled `effectiveFrom` on publish; cancel-scheduled confirm + `POST .../cancel-scheduled`.
- **S-2 / S-3 / OWN-06:** Stripe pricing sub-tab renamed **Catalog sync**; runtime mode banner; per-version TEST/LIVE status chips; FAILED retry via mapping sync; cross-mode and DRAFT admission guards; manual mapping in collapsible Advanced.
- Nine-locale keys under `master.billing.pricing.*` (publish, schedule, stripe, tabs).

## Non-effects

- No Playwright matrix (P6-PR4). No Dashboard KPI work. No deploy.