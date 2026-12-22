# STI-P2-PR-012 — Hybrid payment method provider APIs (STI-F010)

**Date:** 2026-12-21  
**Phase:** PH-4-PM  
**Predicates:** Owner Plan Admission EFFECTIVE; **CBE-GATE-SF1** certified @ `1d96213087b8563201bfdf8141c47f8f0cc2e227` (#2873)

## Finding

| ID | Change |
|----|--------|
| STI-F010 | Tenant-facing **SetupIntent** + **Customer Portal** provider surface for SUB UI (embedded Element vs portal redirect) |

## Scope (files)

| File | Role |
|------|------|
| `stripe-payment-method.service.ts` | Stripe SetupIntent + portal session; webhook outcome handlers (success sync, fail, cancel) |
| `domain/stripe-payment-methods.ts` | SUB handoff types, metadata + idempotency helpers, org binding asserts |
| `stripe-prepared.service.ts` | Fail-closed prepared layer delegating to payment method service |

Tenant HTTP routes remain on `BillingController` (`POST billing/stripe/setup-intent`, `POST billing/stripe/customer-portal`) — wired via `TenantBillingPaymentMethodsService` (SUB-P2-PR-043 consumer).

## Security

- Organization id in SetupIntent metadata + `assertSetupIntentOrganization` on webhook paths
- Portal `returnUrl` allowlist via `StripeBillingService.resolvePortalReturnUrl`
- IAM: `billing.write` on setup/portal mutations (existing controller guards)
- No PAN/CVC persistence; mirror stores safe fields only

## Acceptance

- **ACC-F010-SETUP-INTENT** — mocked Stripe SetupIntent + portal session creation with org metadata and idempotency key
- **ACC-JA-STI-03** — mocked success (sync), fail (`SETUP_FAILED` outbox), abandon (`SETUP_CANCELED` outbox)

Genuine Stripe Test Mode execution for JA-STI-03 remains **SEPARATE_OWNER_AUTHORIZATION** (PR-024 harness).

## Rollback

Disable tenant routes or Stripe configuration; prepared layer returns `NOT_CONFIGURED` (501) without mutating mirrors.