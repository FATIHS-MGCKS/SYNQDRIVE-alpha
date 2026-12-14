# SUB P1 — Findings register

Severity: **P0** (commercial/security blocker), **P1** (major), **P2** (moderate), **P3** (minor / debt).

| ID | Sev | Class | Summary | Inventory / OBS / HF | Code evidence |
|----|-----|-------|---------|----------------------|---------------|
| **SUB-F-001** | P0 | Architecture conflict | Dual entitlement plane: Rental productive access uses `OrganizationProduct` ACTIVE only; billing contract can be cancelled independently | HF-004, HF-012, OBS-002/003, CBE-INV-0026–0028 | `product-license.guard.ts`, `products.service.ts`, `billing-entitlement-resolver.service.ts` |
| **SUB-F-002** | P0 | Defect (governance) | `POST /api/v1/admin/products/assign` sets ACTIVE without billing preconditions | OBS-002, CBE-INV-0033 area | `products.service.ts` assignProductForMasterAdmin |
| **SUB-F-003** | P0 | Missing capability | Subscription cancel/end does not project to operational product rows | OBS-003, F.S Mobility symptom class | `subscription-lifecycle.service.ts` (no OrganizationProduct writes) |
| **SUB-F-004** | P1 | Architecture conflict | Competing assign: `assign-rental`/`assign-fleet` vs catalog assign (HF-012) | HF-012, CBE-INV-0003 | `MasterSubscriptionController`, `ProductsController` |
| **SUB-F-005** | P1 | Defect | Legacy `POST /api/v1/billing/subscriptions` creates ACTIVE sub without command inbox or lifecycle (HF-011) | HF-011, CBE-INV-0021 | `billing.controller.ts`, `billing.service.ts` |
| **SUB-F-006** | P1 | Architecture conflict | Stripe webhook `applyStripeSubscription` updates DB status without lifecycle transition guards | G-01 STI boundary | `stripe-billing.service.ts`, `stripe-webhook-dispatcher.service.ts` |
| **SUB-F-007** | P1 | UX / consistency | MA shows contradictory commercial picture across org billing tab, subscription detail, contract drawer | OBS-006 | `OrganizationDetailView.tsx`, `BillingSubscriptionDetailView.tsx`, `useMasterOrgContract.ts` |
| **SUB-F-008** | P1 | UX / consistency | Post–contract mutation refresh updates overview only; subscription detail & org tab stay stale | OBS-006 | `BillingControlCenter.tsx` onContractUpdated |
| **SUB-F-009** | P1 | Missing capability | MA payment method management UI unmounted (`BillingPaymentMethodsTab` dead) | OBS-007, CBE-INV-0058 | `BillingPaymentMethodsTab.tsx` (zero imports) |
| **SUB-F-010** | P1 | Performance risk | Tenant `BillingTab` eager parallel fetches incl. duplicate invoice queries | OBS-008 | `BillingTab.tsx`, dual `useBillingInvoices` |
| **SUB-F-011** | P2 | Missing capability | `cancelImmediately` / `markPastDue` lifecycle methods lack Master HTTP exposure | SUB-INV-EXT-003 | `subscription-lifecycle.service.ts` |
| **SUB-F-012** | P2 | Architecture gap | CANCEL_SCHEDULED → CANCELLED allowed in domain matrix but no Master finalize; likely Stripe-only path | SC-09/SC-10 | `subscription-lifecycle.ts`, webhook path |
| **SUB-F-013** | P2 | Defect | `BillingEntitlementResolver` vs `core/entitlements/v1` TRIAL semantics differ from `ProductLicenseGuard` | SUB-F-001 related | `entitlements-policy.ts`, guard |
| **SUB-F-014** | P2 | Missing enforcement | `OrganizationProduct.expiresAt` not enforced at guards | CBE discovery | `product-license.guard.ts` |
| **SUB-F-015** | P2 | Missing capability | Fleet lacks Rental-style `RequireProduct(FLEET)` HTTP guard inventory | CBE-INV scope | grep inventory / controllers |
| **SUB-F-016** | P1 | Missing capability | Formal discounts do not provision Stripe coupons (`stripeCouponId` never set on add) | OBS-004/005, G-01 | `billing-subscription-admin.service.ts` addDiscount |
| **SUB-F-017** | P2 | Data hygiene | `BillingDiscountStatus.EXPIRED` unused; expiry query-time only | SUB-A05 | `discount-resolver.service.ts` |
| **SUB-F-018** | P2 | Validation gap | `addDiscount` does not validate `subscriptionItemId` belongs to subscription | SUB-A05 | `billing-subscription-admin.service.ts` |
| **SUB-F-019** | P2 | Policy gap | No single-discount replacement / stacking policy; multiple ACTIVE discounts stack | OBS-005 scenario | `discount-calculator.ts` |
| **SUB-F-020** | P2 | Pricing consistency | As-of resolution for billable vehicles vs pricing resolver base-item selection can diverge | SUB-A04 | `pricing-resolver.service.ts`, `billing-base-subscription-item-as-of.ts` |
| **SUB-F-021** | P1 | UX | Tenant invoice open failures plausible at detail/hosted/PDF chain (runtime unverified) | OBS-009 | `TenantInvoiceDetailDrawer`, orgInvoice* APIs |
| **SUB-F-022** | P2 | UX / integration | Tenant add-PM is Customer Portal only; `orgStripeSetupIntent` unused in UI | OBS-010 | `TenantPaymentMethodsSection`, `api.ts` |
| **SUB-F-023** | P2 | i18n debt | Tenant SaaS billing surfaces largely hardcoded German (~72 inventory rows) | 9-locale rule | `hardcoded-copy-inventory.json`, `Tenant*` components |
| **SUB-F-024** | P3 | Dead code | SetupIntent API surface without frontend consumer | SUB-INV-EXT-001 | `api.ts` orgStripeSetupIntent |
| **SUB-F-025** | P3 | Dead code | `useAdminBillingCore` / `BillingOverviewTab` superseded by operational loaders | CBE-INV-0059 | master billing components |
| **SUB-F-026** | P1 | Test gap | No Playwright coverage for tenant `BillingTab` (HF-013) | HF-013 | `frontend/e2e/` |
| **SUB-F-027** | P1 | Production readiness | P7 certification merged; deploy not authorized; 2B.10 NO-GO draft #974 open | HF-005, HF-006, OBS-011 | evidence refs in HF register |
| **SUB-F-028** | P2 | Documentation | Parallel `docs/billing/*` vs `architecture/billing-saas` (HF-014) | HF-014, CBE-INV-0075 | docs tree |
| **SUB-F-029** | P2 | Security (latent) | `EntitlementResolverService` legacy merge dormant but could confuse if reactivated | SUB-A03 | entitlement resolver services |
| **SUB-F-030** | P0 | Runtime evidence gap | F.S Mobility Services root cause **not proven** without authorized org-scoped runtime trace | OBS-001–011 | N/A — `SUB_P1_RUNTIME_EVIDENCE_GAPS.md` |

### Aggregate counts

| Field | Value |
|-------|-------|
| `FINDINGS_TOTAL` | 30 |
| `FINDINGS_P0` | 4 |
| `FINDINGS_P1` | 11 |
| `FINDINGS_P2` | 13 |
| `FINDINGS_P3` | 2 |
| `FINDINGS_AGGREGATE_RECONCILED` | YES — counts derived from severity column above (SUB-F-001–030); prior terminal draft incorrectly listed P1=12 / P2=12 |
| `UNVERIFIED_RISKS_TOTAL` | 8 — see `SUB_P1_UNVERIFIED_RISKS_REGISTER.md` (UR-001–UR-008) |

Each finding includes expected vs actual behavior, financial/product-access impact, STI cross-deps, and remediation **direction only** (no implementation in P1) in package evidence files.