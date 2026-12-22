# STI-P2-PR-014 — Invoice and payment mirror completeness

**Date:** 2026-12-21  
**Phase:** PH-5-INV  
**Baseline:** `main` @ `1d96213087b8563201bfdf8141c47f8f0cc2e227` (CBE-GATE-SF1 certified)  
**Predicates:** OWNER_PLAN_ADMISSION EFFECTIVE; CBE-GATE-SF1 certified

## Deliverables

| Finding | Implementation |
|---------|----------------|
| STI-F012 | `resolveSubscriptionForMirror` falls back to existing `BillingInvoice` → local subscription when Stripe subscription mapping is temporarily missing |
| STI-F013 | `invoice.updated` added to billing webhook matrix, fixtures, and dispatcher switch |
| STI-F014 | `resolveStripeInvoiceSubscriptionId` reads legacy `subscription` and `parent.subscription_details.subscription` |
| STI-F015 | `BILLING_HOSTED_INVOICE_UNAVAILABLE` distinct from `BILLING_INVOICE_NOT_FOUND` on hosted URL route |

## Acceptance

- ACC-F012, ACC-F013, ACC-F014, ACC-F015, ACC-JA-STI-04 (backend Jest)

## Rollback

Read-only mirror mode — revert webhook dispatch for `invoice.updated` and restore prior tenant hosted-invoice error code if needed.

## Prohibitions respected

No SUB/PDI edits; no Stripe API writes; no production deploy.