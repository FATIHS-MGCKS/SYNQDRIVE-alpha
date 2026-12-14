# CBE P0 — Owner-reported observations (unverified)

Organization context: **F.S Mobility Services** — treat as **OWNER_REPORTED_UNVERIFIED**. No runtime investigation or data mutation in P0.

| ID | Observation | Registered | Deep-audit allocation | Inventory / path hooks |
|----|-------------|------------|------------------------|-------------------------|
| **OBS-001** | Master Admin org details show **cancelled** subscription | YES | **SUB** (+ **STI** for Stripe mirror lag) | `OrganizationDetailView` billing tab; `BillingSubscriptionsOperationalService`; Stripe status mappers |
| **OBS-002** | SYNQDRIVE Rental can still be **assigned** while subscription cancelled | YES | **SUB** (primary); **OTHER_EXISTING_AUTHORITY** (Products) | `OrganizationProductsTab` → `admin/products/assign`; `ProductLicenseGuard` vs `BillingEntitlementResolver` (**P6C** policy) |
| **OBS-003** | Product assignment and subscription status **inconsistent** | YES | **SUB** | Dual plane: `OrganizationProduct` vs `BillingSubscription.status` |
| **OBS-004** | Subscription activation with **individual commercial conditions** not sufficiently supported | YES | **SUB** | `MasterSubscriptionController` discounts, draft/assign, `BillingDiscount`; org overrides |
| **OBS-005** | Owner requires **org-specific discounts** (incl. 100%) with **validity periods** | YES | **SUB** | `masterSubscriptionAddDiscount` / `BillingDiscount` model; UX in `BillingOrgDetailDrawer` |
| **OBS-006** | Org billing detail vs **Contract Actions drawer** inconsistent / disconnected | YES | **SUB** | `BillingOrgDetailDrawer` + `useMasterOrgContract` vs org detail billing tab vs `BillingControlCenter` |
| **OBS-007** | Master Admin **payment method** management incomplete / non-functional | YES | **STI** (+ **SUB** UX) | Unmounted `BillingPaymentMethodsTab`; admin PM routes on `BillingController` |
| **OBS-008** | Org-side Billing / Subscription **inconsistent and slow** | YES | **SUB** (+ perf package in STI/SUB) | `BillingTab` + hooks; cache in `billing-query.utils.ts` — perf **UNVERIFIED** |
| **OBS-009** | Org-side **Invoices fail to open** | YES | **STI** (+ **SUB** tenant UI) | `TenantBillingInvoicesTab`, `TenantInvoiceDetailDrawer`, `orgInvoice*` APIs, webhook mirror |
| **OBS-010** | Org-side **Add Payment Method** needs verification | YES | **STI** | `TenantBillingPaymentMethodTab`, `orgStripeSetupIntent`, `sync-payment-methods` |
| **OBS-011** | Overall commercial billing workflows **not production-ready** | YES | **SUB** + **STI** (holistic) | P7 `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION`; open 2B.x drafts #974 NO-GO |

**Totals:** 11 registered, 11 allocated.

**Required runtime evidence (future audits):** staging or Owner-authorized test org; Stripe Test Mode read-only or scripted flows; no P0 execution.