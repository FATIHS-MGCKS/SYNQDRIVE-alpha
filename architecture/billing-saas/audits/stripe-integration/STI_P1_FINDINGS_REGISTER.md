# STI P1 — Findings register

**Total:** 28 | Machine-readable: [`STI_P1_FINDINGS_REGISTER.json`](STI_P1_FINDINGS_REGISTER.json)

## STI-F001 (P1) — Unpinned Stripe API version
- **Classification:** REGRESSION_RISK
- **Evidence:** `backend/src/modules/billing/stripe-client.util.ts`
- **Inventory:** CBE-INV-0025
- **Historical:** HF-001
- **Actual:** SDK default 2025-02-24.acacia; caret dep may drift
- **Remediation direction:** Pin apiVersion in client factory
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F002 (P1) — Webhook→outbox→push subscription ping-pong risk
- **Classification:** DEFECT
- **Evidence:** `BillingStripeSyncListenerService + dispatcher`
- **Inventory:** CBE-INV-0013, 0011
- **Owner OBS:** OBS-001
- **Actual:** Pull apply then SUBSCRIPTION_CHANGED push may re-update Stripe
- **Remediation direction:** Break loop or gate push on webhook-origin
- **Acceptance evidence:** DATABASE_INTEGRATION

## STI-F003 (P1) — Webhook outbox aggregateId uses Stripe sub id; listener expects local UUID
- **Classification:** DEFECT
- **Evidence:** `stripe-webhook-dispatcher + listener`
- **Inventory:** CBE-INV-0013
- **Actual:** Outbox correlationId mismatch → retries/DLQ
- **Remediation direction:** Include local subscriptionId in webhook outbox payload
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F004 (P1) — No Stripe coupon create/attach for local BillingDiscount
- **Classification:** MISSING_CAPABILITY
- **Evidence:** `billing-subscription-admin.service.ts`
- **Owner OBS:** OBS-005
- **Actual:** Local 100% discount never reaches Stripe
- **Remediation direction:** Coupon mirror + sync on discount mutations
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F005 (P1) — Catalog v2 consumer default OFF; publish bakes NONE target
- **Classification:** DEFECT
- **Evidence:** `billing-stripe-catalog-v2-consumer.ts`
- **Inventory:** CBE-INV-0022
- **Historical:** HF-001
- **Actual:** Published prices may never sync to Stripe
- **Remediation direction:** Enable consumer + verified account or manual stripe-sync
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F006 (P2) — StripeWebhookProcessorService stub; no replay
- **Classification:** DEFECT
- **Evidence:** `stripe-webhook.processor.service.ts`
- **Inventory:** CBE-INV-0011
- **Owner OBS:** OBS-009
- **Historical:** HF-002
- **Actual:** STUCK_WEBHOOK auto-fix does not re-dispatch
- **Remediation direction:** Implement replay or document Stripe-only retry
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F007 (P2) — UNRESOLVED_MAPPING terminal for webhooks
- **Classification:** DEFECT
- **Evidence:** `stripe-webhook.service.ts`
- **Inventory:** CBE-INV-0011
- **Owner OBS:** OBS-010
- **Actual:** Org cannot resolve → permanent ignore
- **Remediation direction:** Reprocess queue when mapping appears
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F008 (P2) — Duplicate ensureCustomer race; no Stripe idempotency
- **Classification:** DEFECT
- **Evidence:** `stripe-billing.service.ts`
- **Inventory:** CBE-INV-0009
- **Owner OBS:** OBS-010
- **Actual:** Concurrent portal/setup may orphan customers
- **Remediation direction:** Idempotency-Key on customers.create
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F009 (P2) — stripeMode not set on initial customer mapping
- **Classification:** REGRESSION_RISK
- **Evidence:** `stripe-billing.service.ts`
- **Inventory:** CBE-INV-0009
- **Owner OBS:** OBS-001
- **Actual:** Reverse lookup mode filter misses PM webhooks
- **Remediation direction:** Persist stripeMode on customer write
- **Acceptance evidence:** DATABASE_INTEGRATION

## STI-F010 (P2) — Tenant SetupIntent API unused; add-PM portal-only
- **Classification:** DEFECT
- **Evidence:** `TenantPaymentMethodsSection.tsx`
- **Inventory:** CBE-INV-0063
- **Owner OBS:** OBS-010
- **Actual:** In-app add PM path dead
- **Remediation direction:** Wire UI or remove API
- **Acceptance evidence:** BROWSER_E2E

## STI-F011 (P2) — Master PM admin tab unmounted
- **Classification:** DEFECT
- **Evidence:** `BillingPaymentMethodsTab.tsx`
- **Owner OBS:** OBS-007
- **Actual:** No MA PM management UI
- **Remediation direction:** SUB UX remediation
- **Acceptance evidence:** STATIC

## STI-F012 (P2) — Invoice mirror skips without local subscription
- **Classification:** DEFECT
- **Evidence:** `stripe-invoice-mirror.service.ts`
- **Inventory:** CBE-INV-0017
- **Owner OBS:** OBS-009
- **Actual:** Tenant invoice list empty
- **Remediation direction:** Relax guard or sync subscription first
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F013 (P2) — invoice.updated not in webhook matrix
- **Classification:** DEFECT
- **Evidence:** `stripe-webhook-matrix.ts`
- **Inventory:** CBE-INV-0011
- **Owner OBS:** OBS-009
- **Actual:** PDF/hosted URLs may stay null
- **Remediation direction:** Add handler or retrieve on finalized only
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F014 (P2) — Invoice API version drift (parent.subscription_details)
- **Classification:** UNVERIFIED_RISK
- **Evidence:** `stripe-invoice-mirror.service.ts`
- **Inventory:** CBE-INV-0017
- **Owner OBS:** OBS-009
- **Actual:** May break subscription linkage on new API objects
- **Remediation direction:** Pin apiVersion + integration test
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F015 (P2) — Hosted invoice missing returns INVOICE_NOT_FOUND
- **Classification:** DEFECT
- **Evidence:** `tenant-billing-invoices.service.ts`
- **Inventory:** CBE-INV-0067
- **Owner OBS:** OBS-009
- **Actual:** UI conflates errors
- **Remediation direction:** Distinct error code
- **Acceptance evidence:** UNIT

## STI-F016 (P2) — No first-party dunning engine
- **Classification:** MISSING_CAPABILITY
- **Evidence:** `—`
- **Historical:** HF-007
- **Actual:** Relies on Stripe Smart Retry only
- **Remediation direction:** Document + reconcile past_due
- **Acceptance evidence:** STATIC

## STI-F017 (P2) — Reconciliation WRONG_PRICE_ID misses tier→flat mapping
- **Classification:** DEFECT
- **Evidence:** `billing-reconciliation.ts`
- **Inventory:** CBE-INV-0015
- **Historical:** HF-001
- **Actual:** P1R flat price matches id
- **Remediation direction:** Parity/tier scheme detector
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F018 (P2) — Outbox DLQ no billing replay API
- **Classification:** DEFECT
- **Evidence:** `billing-domain-event-outbox`
- **Inventory:** CBE-INV-0012
- **Historical:** HF-002
- **Actual:** Primary sync DLQ alert-only
- **Remediation direction:** Authorized replay tool
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F019 (P2) — Livemode mismatch returns HTTP 500
- **Classification:** SECURITY
- **Evidence:** `stripe-webhook.service.ts`
- **Inventory:** CBE-INV-0004
- **Actual:** Stripe retries storm
- **Remediation direction:** Prefer 400 + metric
- **Acceptance evidence:** UNIT

## STI-F020 (P2) — Admin sync-stripe is pull-only not contract push
- **Classification:** DEFECT
- **Evidence:** `billing.controller.ts`
- **Inventory:** CBE-INV-0009
- **Owner OBS:** OBS-001
- **Actual:** Operators expect push
- **Remediation direction:** Document + SUB lifecycle path
- **Acceptance evidence:** STATIC

## STI-F021 (P2) — Status mapper collapses CANCEL_SCHEDULED to ACTIVE in DB
- **Classification:** DEFECT
- **Evidence:** `stripe-subscription-status.mapper.ts`
- **Inventory:** CBE-INV-0010
- **Owner OBS:** OBS-001
- **Actual:** Display drift vs Stripe cancel_at_period_end
- **Remediation direction:** SUB display layer
- **Acceptance evidence:** UNIT

## STI-F022 (P3) — Boot continues with Stripe unconfigured
- **Classification:** UNVERIFIED_RISK
- **Evidence:** `stripe.config.ts`
- **Inventory:** CBE-INV-0025
- **Actual:** 501 on APIs until configured
- **Remediation direction:** Fail-closed prod option
- **Acceptance evidence:** STATIC

## STI-F023 (P3) — STRIPE_ACCOUNT_ID not in .env.example
- **Classification:** UNVERIFIED_RISK
- **Evidence:** `stripe-catalog-mapping.service.ts`
- **Inventory:** CBE-INV-0022
- **Actual:** Mappings stay UNVERIFIED
- **Remediation direction:** Document + verify flow
- **Acceptance evidence:** STATIC

## STI-F024 (P3) — No REAL_STRIPE_TEST_MODE CI evidence
- **Classification:** TEST_GAP
- **Evidence:** `billing-stripe-sandbox.matrix.ts`
- **Inventory:** CBE-INV-0088
- **Actual:** Mocks claimed as live in matrix metadata
- **Remediation direction:** Owner-authorized Test Mode harness
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F025 (P3) — Webhook fixtures cover ~12/23 matrix types
- **Classification:** TEST_GAP
- **Evidence:** `__fixtures__/stripe-sandbox/events`
- **Inventory:** CBE-INV-0011
- **Actual:** Regression gaps
- **Remediation direction:** Expand fixtures
- **Acceptance evidence:** MOCKED_INTEGRATION

## STI-F026 (P2) — Products assign does not touch Stripe (verified)
- **Classification:** OUTSIDE_STI
- **Evidence:** `products.service.ts`
- **Owner OBS:** OBS-002
- **Historical:** HF-004
- **Actual:** Expected dual plane
- **Remediation direction:** SUB entitlement audit
- **Acceptance evidence:** STATIC

## STI-F027 (P3) — Reconciliation full scan + 150ms sleep per sub
- **Classification:** PERF
- **Evidence:** `billing-reconciliation.service.ts`
- **Inventory:** CBE-INV-0015
- **Owner OBS:** OBS-008
- **Actual:** Slow at scale
- **Remediation direction:** Batch tuning
- **Acceptance evidence:** STATIC

## STI-F028 (P3) — BillingController Stripe mutations require MASTER_ADMIN not delegate
- **Classification:** SECURITY
- **Evidence:** `billing.controller.ts`
- **Inventory:** CBE-INV-0034
- **Owner OBS:** OBS-007
- **Actual:** Delegates cannot sync/recon
- **Remediation direction:** Policy choice
- **Acceptance evidence:** STATIC
