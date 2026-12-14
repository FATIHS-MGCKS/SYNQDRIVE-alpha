# STI P1 — Findings register

Schema v2: `STI_P1_FINDINGS_REGISTER.json`
**Reclassifications:** STI-F002: DEFECT→REGRESSION_RISK, STI-F005: DEFECT→DOCUMENTED_RELEASE_GATE, STI-F005: sev P1→P2, STI-F016: MISSING_CAPABILITY→DOCUMENTED_PROVIDER_STRATEGY, STI-F019: SECURITY→UNVERIFIED_RISK, STI-F021: DEFECT→INTENTIONAL_MODELING_WITH_DISPLAY_RISK, STI-F026: OUTSIDE_STI→AUTHORITY_BOUNDARY, STI-F028: SECURITY→POLICY_INTENTIONAL

## STI-F001 (P1) — Unpinned Stripe API version
- **Classification:** REGRESSION_RISK
- **Expected:** Single pinned Stripe API version across REST client, webhooks, and invoice/subscription object shapes
- **Actual:** Lockfile installs stripe@17.7.0; client uses `new Stripe(key,{typescript:true})` with no apiVersion; package exports ApiVersion='2025-02-24.acacia'
- **Root cause:** No explicit apiVersion in getStripeClient (stripe-client.util.ts:16)
- **Uncertainty:** Webhook endpoint API version in Dashboard not visible in repository
- **Evidence:** `backend/src/modules/billing/stripe-client.util.ts`
- **Inventory:** CBE-INV-0025
- **Acceptance:** MOCKED_INTEGRATION

## STI-F002 (P1) — Redundant outbound Stripe sync after webhook projection (loop risk)
- **Classification:** REGRESSION_RISK
- **Expected:** Webhook-projected state should not trigger unnecessary outbound Stripe updates
- **Actual:** handleSubscriptionEvent applies Stripe subscription locally then enqueues lifecycle outbox; delivered events invoke BillingStripeSyncListenerService → orchestrator.updateStripeSubscription without pre-check that Stripe already matches
- **Root cause:** No origin/suppression gate between webhook pull path and push listener (dispatcher.ts:190-221 + listener.ts:31-58)
- **Uncertainty:** Infinite loop not proven — would require Stripe to re-emit subscription.updated on no-op API updates
- **Evidence:** `BillingStripeSyncListenerService + dispatcher`
- **Inventory:** CBE-INV-0011, CBE-INV-0013, CBE-INV-0010
- **Acceptance:** DATABASE_INTEGRATION

## STI-F003 (P1) — Webhook outbox aggregateId uses Stripe sub id; listener expects local UUID
- **Classification:** DEFECT
- **Expected:** Outbox-delivered Stripe sync resolves local BillingSubscription by UUID
- **Actual:** Webhook enqueue sets aggregateId=Stripe subscription id (sub_*) (dispatcher:206); processor sets correlationId=aggregateId (outbox.processor:56); listener uses payload.subscriptionId || correlationId (listener:39-42); resolveSubscription looks up id=sub_* → NOT_FOUND
- **Root cause:** Webhook outbox rows omit local subscriptionId in payload and misuse aggregateId namespace
- **Uncertainty:** None for code path; DLQ/retry frequency UNVERIFIED in production
- **Evidence:** `stripe-webhook-dispatcher + listener`
- **Inventory:** CBE-INV-0013, CBE-INV-0011, CBE-INV-0012
- **Acceptance:** MOCKED_INTEGRATION

## STI-F004 (P1) — No Stripe coupon create/attach for local BillingDiscount
- **Classification:** MISSING_CAPABILITY
- **Expected:** Commercial BillingDiscount (incl. 100% time-boxed) projects to Stripe Coupon + subscription attachment
- **Actual:** addDiscount creates BillingDiscount rows only without stripeCouponId (billing-subscription-admin.service.ts:589-606); orchestrator resolveStripeDiscounts attaches only pre-existing stripeCouponId (orchestrator.ts:248-262,394-396)
- **Root cause:** No Stripe coupon create/sync on discount mutation paths
- **Uncertainty:** Whether 100% renewal requires PM depends on Stripe account settings — not runtime-tested
- **Evidence:** `billing-subscription-admin.service.ts`
- **Inventory:** CBE-INV-0010, CBE-INV-0022
- **Acceptance:** REAL_STRIPE_TEST_MODE

## STI-F005 (P2) — Stripe catalog v2 consumer gated OFF by env (Pricebook release authority)
- **Classification:** DOCUMENTED_RELEASE_GATE
- **Expected:** Catalog sync activates only under Owner Pricebook P3–P7 release + verified Stripe account
- **Actual:** isStripeCatalogV2ConsumerEnabled requires BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED==='true' (billing-stripe-catalog-v2-consumer.ts:21-24); contract spec asserts flag unset in .env.example; publish may set externalTarget NONE when consumer disabled/unverified
- **Root cause:** Intentional fail-closed rollout gate — not unilateral defect
- **Uncertainty:** Whether mappings are operationally ready when flag enabled — UNVERIFIED
- **Evidence:** `billing-stripe-catalog-v2-consumer.ts`
- **Inventory:** CBE-INV-0022
- **Acceptance:** MOCKED_INTEGRATION

## STI-F006 (P2) — StripeWebhookProcessorService stub; no replay
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** STUCK_WEBHOOK auto-fix does not re-dispatch
- **Root cause:** Implement replay or document Stripe-only retry
- **Uncertainty:** None unless noted
- **Evidence:** `stripe-webhook.processor.service.ts`
- **Inventory:** CBE-INV-0011
- **Acceptance:** MOCKED_INTEGRATION

## STI-F007 (P2) — UNRESOLVED_MAPPING terminal for webhooks
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** Org cannot resolve → permanent ignore
- **Root cause:** Reprocess queue when mapping appears
- **Uncertainty:** None unless noted
- **Evidence:** `stripe-webhook.service.ts`
- **Inventory:** CBE-INV-0011
- **Acceptance:** MOCKED_INTEGRATION

## STI-F008 (P2) — Duplicate ensureCustomer race; no Stripe idempotency
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** Concurrent portal/setup may orphan customers
- **Root cause:** Idempotency-Key on customers.create
- **Uncertainty:** None unless noted
- **Evidence:** `stripe-billing.service.ts`
- **Inventory:** CBE-INV-0009
- **Acceptance:** MOCKED_INTEGRATION

## STI-F009 (P2) — stripeMode not set on initial customer mapping
- **Classification:** REGRESSION_RISK
- **Expected:** See finding-specific notes
- **Actual:** Reverse lookup mode filter misses PM webhooks
- **Root cause:** Persist stripeMode on customer write
- **Uncertainty:** None unless noted
- **Evidence:** `stripe-billing.service.ts`
- **Inventory:** CBE-INV-0009
- **Acceptance:** DATABASE_INTEGRATION

## STI-F010 (P2) — Tenant SetupIntent API unused; add-PM portal-only
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** In-app add PM path dead
- **Root cause:** Wire UI or remove API
- **Uncertainty:** None unless noted
- **Evidence:** `TenantPaymentMethodsSection.tsx`
- **Inventory:** CBE-INV-0063
- **Acceptance:** BROWSER_E2E

## STI-F011 (P2) — Master PM admin tab unmounted
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** No MA PM management UI
- **Root cause:** SUB UX remediation
- **Uncertainty:** None unless noted
- **Evidence:** `BillingPaymentMethodsTab.tsx`
- **Acceptance:** STATIC

## STI-F012 (P2) — Invoice mirror skips without local subscription
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** Tenant invoice list empty
- **Root cause:** Relax guard or sync subscription first
- **Uncertainty:** None unless noted
- **Evidence:** `stripe-invoice-mirror.service.ts`
- **Inventory:** CBE-INV-0017
- **Acceptance:** MOCKED_INTEGRATION

## STI-F013 (P2) — invoice.updated not in webhook matrix
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** PDF/hosted URLs may stay null
- **Root cause:** Add handler or retrieve on finalized only
- **Uncertainty:** None unless noted
- **Evidence:** `stripe-webhook-matrix.ts`
- **Inventory:** CBE-INV-0011
- **Acceptance:** MOCKED_INTEGRATION

## STI-F014 (P2) — Invoice API version drift (parent.subscription_details)
- **Classification:** UNVERIFIED_RISK
- **Expected:** See finding-specific notes
- **Actual:** May break subscription linkage on new API objects
- **Root cause:** Pin apiVersion + integration test
- **Uncertainty:** None unless noted
- **Evidence:** `stripe-invoice-mirror.service.ts`
- **Inventory:** CBE-INV-0017
- **Acceptance:** MOCKED_INTEGRATION

## STI-F015 (P2) — Hosted invoice missing returns INVOICE_NOT_FOUND
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** UI conflates errors
- **Root cause:** Distinct error code
- **Uncertainty:** None unless noted
- **Evidence:** `tenant-billing-invoices.service.ts`
- **Inventory:** CBE-INV-0067
- **Acceptance:** UNIT

## STI-F016 (P2) — Dunning relies on Stripe Smart Retry; no first-party dunning engine
- **Classification:** DOCUMENTED_PROVIDER_STRATEGY
- **Expected:** Failed payments transition subscription/invoice state with operator-visible recovery
- **Actual:** invoice.payment_failed webhook handled; no separate SYNQDRIVE dunning scheduler found
- **Root cause:** Provider-owned retry strategy chosen; local notification/ops workflows not implemented in STI scope
- **Uncertainty:** None unless noted
- **Evidence:** `—`
- **Acceptance:** STATIC

## STI-F017 (P2) — Reconciliation WRONG_PRICE_ID misses tier→flat mapping
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** P1R flat price matches id
- **Root cause:** Parity/tier scheme detector
- **Uncertainty:** None unless noted
- **Evidence:** `billing-reconciliation.ts`
- **Inventory:** CBE-INV-0015
- **Acceptance:** MOCKED_INTEGRATION

## STI-F018 (P2) — Outbox DLQ no billing replay API
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** Primary sync DLQ alert-only
- **Root cause:** Authorized replay tool
- **Uncertainty:** None unless noted
- **Evidence:** `billing-domain-event-outbox`
- **Inventory:** CBE-INV-0012
- **Acceptance:** MOCKED_INTEGRATION

## STI-F019 (P2) — Webhook livemode mismatch throws unhandled StripeEnvironmentViolationError
- **Classification:** UNVERIFIED_RISK
- **Expected:** Reject mismatched webhooks with clear non-retry or controlled retry semantics
- **Actual:** assertWebhookLivemode throws StripeEnvironmentViolationError (stripe-environment.util.ts:167-170); unit test expects Error not HttpException (stripe-webhook.service.spec.ts:81-84); Nest default mapping to HTTP status not asserted in repo
- **Root cause:** Environment authority throws plain Error subclass without dedicated HTTP exception filter
- **Uncertainty:** Stripe retry policy on 4xx vs 5xx not verified against Stripe docs in P1
- **Evidence:** `stripe-webhook.service.ts`
- **Inventory:** CBE-INV-0004
- **Acceptance:** UNIT

## STI-F020 (P2) — Admin sync-stripe is pull-only not contract push
- **Classification:** DEFECT
- **Expected:** See finding-specific notes
- **Actual:** Operators expect push
- **Root cause:** Document + SUB lifecycle path
- **Uncertainty:** None unless noted
- **Evidence:** `billing.controller.ts`
- **Inventory:** CBE-INV-0009
- **Acceptance:** STATIC

## STI-F021 (P2) — CANCEL_SCHEDULED stored as BillingStatus.ACTIVE by design
- **Classification:** INTENTIONAL_MODELING_WITH_DISPLAY_RISK
- **Expected:** Consumers distinguish scheduled cancel via domain mapper/displayState
- **Actual:** mapSubscriptionDomainToPrismaBillingStatus maps CANCEL_SCHEDULED→ACTIVE (stripe-subscription-status.mapper.ts:125-128) with domainStatus CANCEL_SCHEDULED preserved in mapper output
- **Root cause:** Legacy Prisma enum narrower than domain; intentional comment in mapper
- **Uncertainty:** Which UI paths read BillingStatus vs domainStatus — not fully traced
- **Evidence:** `stripe-subscription-status.mapper.ts`
- **Inventory:** CBE-INV-0010
- **Acceptance:** UNIT

## STI-F022 (P3) — Boot continues with Stripe unconfigured
- **Classification:** UNVERIFIED_RISK
- **Expected:** See finding-specific notes
- **Actual:** 501 on APIs until configured
- **Root cause:** Fail-closed prod option
- **Uncertainty:** None unless noted
- **Evidence:** `stripe.config.ts`
- **Inventory:** CBE-INV-0025
- **Acceptance:** STATIC

## STI-F023 (P3) — STRIPE_ACCOUNT_ID not in .env.example
- **Classification:** UNVERIFIED_RISK
- **Expected:** See finding-specific notes
- **Actual:** Mappings stay UNVERIFIED
- **Root cause:** Document + verify flow
- **Uncertainty:** None unless noted
- **Evidence:** `stripe-catalog-mapping.service.ts`
- **Inventory:** CBE-INV-0022
- **Acceptance:** STATIC

## STI-F024 (P3) — No REAL_STRIPE_TEST_MODE CI evidence
- **Classification:** TEST_GAP
- **Expected:** CI or certification harness proves live Test Mode Stripe behaviors
- **Actual:** billing-stripe-sandbox.matrix.spec.ts uses fixtures livemode:false only
- **Root cause:** Owner-authorized Test Mode harness
- **Uncertainty:** None unless noted
- **Evidence:** `billing-stripe-sandbox.matrix.ts`
- **Inventory:** CBE-INV-0088
- **Acceptance:** REAL_STRIPE_TEST_MODE

## STI-F025 (P3) — Webhook fixtures cover ~12/23 matrix types
- **Classification:** TEST_GAP
- **Expected:** See finding-specific notes
- **Actual:** Regression gaps
- **Root cause:** Expand fixtures
- **Uncertainty:** None unless noted
- **Evidence:** `__fixtures__/stripe-sandbox/events`
- **Inventory:** CBE-INV-0011
- **Acceptance:** MOCKED_INTEGRATION

## STI-F026 (P2) — Products assign does not touch Stripe (verified)
- **Classification:** AUTHORITY_BOUNDARY
- **Expected:** See finding-specific notes
- **Actual:** Expected dual plane
- **Root cause:** SUB entitlement audit
- **Uncertainty:** None unless noted
- **Evidence:** `products.service.ts`
- **Inventory:** CBE-INV-0033
- **Acceptance:** STATIC

## STI-F027 (P3) — Reconciliation full scan + 150ms sleep per sub
- **Classification:** PERF
- **Expected:** See finding-specific notes
- **Actual:** Slow at scale
- **Root cause:** Batch tuning
- **Uncertainty:** None unless noted
- **Evidence:** `billing-reconciliation.service.ts`
- **Inventory:** CBE-INV-0015
- **Acceptance:** STATIC

## STI-F028 (P3) — BillingController Stripe mutations require MASTER_ADMIN not delegate
- **Classification:** POLICY_INTENTIONAL
- **Expected:** Financial Stripe mutations restricted to MASTER_ADMIN with MasterBillingGuard
- **Actual:** billing.controller.ts uses @Roles('MASTER_ADMIN') on sync/recon routes
- **Root cause:** Owner policy decision required to expand delegate financial mutations
- **Uncertainty:** None unless noted
- **Evidence:** `billing.controller.ts`
- **Inventory:** CBE-INV-0034
- **Acceptance:** STATIC
