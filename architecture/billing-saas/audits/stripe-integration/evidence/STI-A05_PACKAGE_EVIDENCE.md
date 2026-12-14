# STI-A05 — Payment methods, SetupIntents, mandates

**Baseline:** `e7adf101c` | **Findings:** STI-F010, STI-F011, STI-F008, STI-F009 | **OBS:** OBS-007, OBS-010

## Backend entry points

| Symbol | Path | Role |
|--------|------|------|
| `StripePaymentMethodService` | `stripe-payment-method.service.ts` | Mirror sync, SetupIntent creation (API) |
| `StripeBillingService.ensureCustomer` | `stripe-billing.service.ts` | Customer for portal/PM |
| Webhook handlers | `stripe-webhook-dispatcher.service.ts` | `payment_method.*`, `setup_intent.*` events |

Mutation authority: org-scoped tenant APIs + `MASTER_ADMIN` billing routes (`billing.controller.ts`).

## Tenant UI (OBS-010)

- `TenantBillingPaymentMethodTab.tsx` renders `TenantPaymentMethodsSection`.
- Section props: `onOpenPortal` only for add flow — **no** SetupIntent confirm UI (`TenantPaymentMethodsSection.tsx:26-42`, portal CTA in template).
- **Verified:** add-PM user journey is **Customer Portal** when backend returns portal URL.

## Master Admin UI (OBS-007)

- Component exists: `frontend/src/master/components/billing/BillingPaymentMethodsTab.tsx`.
- **Repository-confirmed:** no imports of `BillingPaymentMethodsTab` elsewhere in `frontend/src/master/` (static grep closeout) → tab **unmounted**.
- Backend admin PM/sync routes exist on `BillingController` under `@Roles('MASTER_ADMIN')` / `MasterBillingGuard`.

## Data flow (happy path, code)

Portal session → Stripe-hosted PM collection → webhooks `payment_method.attached` → `syncPaymentMethods` → `BillingPaymentMethod` rows.

## Negative paths

- Stripe not configured → tenant stripe UI state `not_configured` (section lines 65-71).
- Detach/default via tenant APIs (handlers in PM service — traced in specs).

## Verification level

**CODE_TRACED**; **no** browser E2E or Test Mode SetupIntent run in P1.

## SUB boundary

In-app SetupIntent UX wiring and MA shell integration — **SUB** (see `STI_P1_SUB_CROSS_WORKSTREAM_HANDOFF.md`).