# STI P1 — Scope and coverage matrix

**Denominator:** CBE P0 frozen inventory rows with `scopeAllocation=STI` = **22**.

**Result:** **22/22 AUDITED** (see `STI_P1_SCOPE_COVERAGE_MATRIX.json`).

**Extension:** **2** newly discovered surfaces appended in `STI_P1_INVENTORY_EXTENSION.json` (does not modify CBE JSON).

**Shared interfaces:** **10/10** disposition in [`STI_P1_SHARED_INTERFACE_AUDIT.md`](STI_P1_SHARED_INTERFACE_AUDIT.md) (STI-relevant facets).

**Audit packages:** **12/12** complete (`evidence/STI-A01` … `STI-A12`).

## STI inventory rollup

| ID | Surface | Owner field | Package focus |
|----|---------|-------------|---------------|
| CBE-INV-0004 | StripeWebhookController | STI | Multi |
| CBE-INV-0009 | StripeBillingService | STI | Multi |
| CBE-INV-0010 | StripeSubscriptionOrchestratorService | STI | Multi |
| CBE-INV-0011 | StripeWebhookDispatcherService | STI | Multi |
| CBE-INV-0013 | BillingStripeSyncListenerService | STI | Multi |
| CBE-INV-0015 | BillingReconciliationService | STI | Multi |
| CBE-INV-0016 | StripePaymentMethodService | STI | Multi |
| CBE-INV-0017 | StripeInvoiceMirrorService | STI | Multi |
| CBE-INV-0020 | BillingReconciliationScheduler | STI | Multi |
| CBE-INV-0022 | StripeCatalogMappingController | STI | Multi |
| CBE-INV-0025 | StripeEnvironmentModule | STI | Multi |
| CBE-INV-0041 | Prisma BillingInvoice | COMPLETE | Multi |
| CBE-INV-0042 | Prisma BillingPaymentMethod | COMPLETE | Multi |
| CBE-INV-0045 | Prisma BillingStripeCatalogMapping | COMPLETE | Multi |
| CBE-INV-0047 | Prisma BillingReconciliationDrift | COMPLETE | Multi |
| CBE-INV-0048 | Prisma StripeWebhookEvent | COMPLETE | Multi |
| CBE-INV-0063 | TenantBillingPaymentMethodTab | STI | Multi |
| CBE-INV-0074 | P1R risk | STI | Multi |
| CBE-INV-0077 | PR #969 2B.5 | STI | Multi |
| CBE-INV-0088 | stripe sandbox matrix | STI | Multi |
| CBE-INV-0096 | recordInvoice dead | STI | Multi |
| CBE-INV-0104 | webhook security util | STI | Multi |
