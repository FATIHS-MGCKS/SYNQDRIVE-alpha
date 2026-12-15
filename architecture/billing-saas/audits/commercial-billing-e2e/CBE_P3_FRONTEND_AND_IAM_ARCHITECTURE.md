# CBE-P3 — Frontend, IAM, and cross-surface consistency

**Decisions:** OD-004, OD-007

## Surfaces (FEUX + existing routes)

| Surface | Scope |
|---------|--------|
| Organization detail billing | Status, subscription summary aligned with Bridge |
| Organization products | Assignment vs productive state labels |
| Billing Control Center | Contract actions, discounts |
| Contract Actions drawer | Same contract snapshot as org detail (OBS-006) |
| Master Billing PM tab | Mount and wire (OBS-007) |
| Tenant BillingTab | Performance budget (SUB-F-010); invoices + PM |
| Invoice detail/PDF | Tenant drawers |

## State synchronization

- Single billing query cache keys per org; invalidation on lifecycle events (websocket or polling fallback).
- Contract drawer subscribes to same React Query / hook family as org detail.

## IAM (OD-007)

New granular slugs (**design only**, no grants):

- `billing:discount:write`, `billing:contract:cancel`, `billing:payment_method:admin`, `billing:invoice:read`, etc.

Enforcement: server-side on Nest controllers; MFA step-up for mutate slugs on master routes.

## i18n

All new user-visible strings: **9 locales** per platform registry (`de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`).

## Responsive / a11y

Follow `SHARED_DESIGN_SYSTEM.md` L0–L4; no new parallel component system.