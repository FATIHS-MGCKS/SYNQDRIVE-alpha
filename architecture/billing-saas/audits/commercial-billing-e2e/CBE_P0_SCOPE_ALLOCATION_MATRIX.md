# CBE P0 — Scope allocation matrix (provisional)

Derived from `CBE_P0_SYSTEM_INVENTORY.json` (112 rows). Counts by `scopeAllocation`:

| Allocation | Count | Notes |
|------------|------:|-------|
| **STI** | 22 | Stripe SDK, webhooks, sync, PM, invoice mirror, reconciliation |
| **SUB** | 45 | Subscription lifecycle, entitlements UX, MA/org commercial flows |
| **EXISTING_PRICEBOOK_WORKSTREAM** | 10 | Pricebook/version/tier + MA pricing UI + PG CI |
| **EXISTING_DASHBOARD_WORKSTREAM** | 2 | MD V2 consumer surfaces |
| **EXISTING_KPI_WORKSTREAM** | 5 | KPI port, amendment PRs, handoffs |
| **OTHER_EXISTING_AUTHORITY** | 7 | Products catalog, registry, voice billing, legacy docs/billing (0075) |
| **SHARED_INTERFACE** | 10 | Outbox, guards, api clients, entitlements read |
| **OUT_OF_SCOPE_WITH_JUSTIFICATION** | 10 | Connect, rental OrgInvoice, operator shell, email admin |
| **UNRESOLVED** | 0 | Closeout: CBE-INV-0075 → OTHER_EXISTING_AUTHORITY; CBE-INV-0103 → OUT_OF_SCOPE |

**STI_SCOPE_ITEMS:** 22  
**SUB_SCOPE_ITEMS:** 45  
**SHARED_INTERFACE_ITEMS:** 10  
**EXISTING_WORKSTREAM_ITEMS:** 24 (pricebook + dashboard + KPI + other; +0075 legacy doc under billing authority)  
**OUT_OF_SCOPE_ITEMS:** 11 (+ WBI matrix cross-ref)  
**UNRESOLVED_SCOPE_ITEMS:** 0  

Shared interface detail: [`CBE_P0_SHARED_INTERFACE_REGISTER.md`](CBE_P0_SHARED_INTERFACE_REGISTER.md).  

### Shared interfaces (producer → consumer)

| Interface | Producer | Consumer | Mutation authority | Data authority |
|-----------|----------|----------|-------------------|----------------|
| Billing subscription contract | `MasterSubscriptionController` / lifecycle | Stripe orchestrator, entitlement resolver | **SUB** (billing module) | `BillingSubscription*` |
| `SUBSCRIPTION_CHANGED` outbox | Billing TX | Stripe listener, email processor | Billing domain | Outbox row |
| Operational product assign | `ProductsController` | `ProductLicenseGuard` | **Products** module | `OrganizationProduct` |
| Billing entitlement projection | `BillingEntitlementResolver` | Future unified entitlements | **SUB** | Contract-derived |
| KPI drift/count port | Billing read adapters (planned) | Platform Admin dashboard | Billing **read**; no KPI SSOT in dashboard | TBD — HF-008 |
| Tenant `api.billing` | `BillingController` | Rental `BillingTab` | Tenant write via billing APIs | Org-scoped JWT |

**CROSS_WORKSTREAM_CONFLICTS:** Dual entitlement plane (Products vs Billing) — **documented**, not resolved in P0.

**UNRESOLVED_DEPENDENCIES:** KPI **PENDING_EFFECTIVE** blocks autonomous BILLING-KPI-PR1 execution; production deploy gate blocks runtime verification.