# CBE P0 — Shared interface register (closeout)

All **10** `SHARED_INTERFACE` inventory rows reconciled to documented contracts. Group **G** = interface family for matrix rollup.

## G-01 — Transactional domain outbox (billing → async consumers)

| Field | Value |
|-------|-------|
| Inventory IDs | **CBE-INV-0012** (`BillingDomainEventOutboxService`), **CBE-INV-0044** (`BillingDomainEventOutbox` model), **CBE-INV-0091** (`SUBSCRIPTION_CHANGED` payload) |
| Producer | Billing domain mutations (`SubscriptionLifecycleService`, `SubscriptionPriceAssignmentService`, `PricebookMutationAuthorityService` assign path) |
| Consumer | `BillingDomainEventOutboxWorkerService` → `billing.primary`, `billing.email`, optional `billing.stripe_catalog.v2`; **STI:** `BillingStripeSyncListenerService` |
| Data authority | `BillingDomainEventOutbox` + `BillingDomainEventOutboxDelivery` (billing module) |
| Mutation authority | **SUB** writes outbox in same TX as subscription/price assign; workers read-only deliver |
| Deep-audit | **SUB** (semantics); **STI** (Stripe consumer path) |
| Sequencing | P4 assign-outbox before Stripe sync expectations |

## G-02 — Master billing IAM delegate (Users ↔ Billing admin HTTP)

| Field | Value |
|-------|-------|
| Inventory IDs | **CBE-INV-0034** (`MasterBillingGuard`), **CBE-INV-0085** (`users-and-invites` authority) |
| Producer | Users & Invites (platform permission `master-billing`, MFA policy) |
| Consumer | `BillingController`, `MasterSubscriptionController`, pricebook admin routes |
| Data authority | JWT `platformPermissions`; Users & Invites registry |
| Mutation authority | **Users & Invites** grants permission; **Billing** enforces on routes |
| Deep-audit | **SUB** (subscription APIs); shared MFA characterization in P7 suite |
| Sequencing | None vs commercial lifecycle |

## G-03 — Operational entitlements read (Products → external/read consumers)

| Field | Value |
|-------|-------|
| Inventory ID | **CBE-INV-0033** (`core/entitlements/v1`) |
| Producer | `ProductsModule` / `OrganizationProduct` persistence |
| Consumer | Core-style read clients, future apps (not billing mutation) |
| Data authority | `OrganizationProduct` (**platform-product-catalog** authority) |
| Mutation authority | **Products** (`admin/products/assign`); not billing subscription SSOT |
| Deep-audit | **SUB** (dual-plane trace with **CBE-INV-0026–0028**) |
| Sequencing | SUB audit before claiming single entitlement SSOT |

## G-04 — HTTP API clients (frontend ↔ Nest billing controllers)

| Field | Value |
|-------|-------|
| Inventory IDs | **CBE-INV-0067** (tenant), **CBE-INV-0068** (master) |
| Producer | `BillingController`, `MasterSubscriptionController` |
| Consumer | Rental `BillingTab` hooks; Master `BillingControlCenter` / drawers |
| Data authority | Org-scoped JWT + `resolveOrgScope` |
| Mutation authority | Tenant `billing:*`; master `MASTER_ADMIN` / delegate + MFA |
| Deep-audit | **SUB** (tenant + MA UX); **STI** where Stripe setup-intent/invoice endpoints |
| Sequencing | None |

## G-05 — Binding architecture contracts (docs ↔ implementation)

| Field | Value |
|-------|-------|
| Inventory ID | **CBE-INV-0070** (`architecture/billing-saas/contracts/`) |
| Producer | Billing SaaS authority (P1 seals) |
| Consumer | All P2–P7 implementation + certification |
| Data authority | Contract documents (not DB) |
| Mutation authority | Owner-governed contract changes only |
| Deep-audit | **STI+SUB** (verify code conforms) |
| Sequencing | Admitted P3–P7 plan pinned @ `9993e654…` |

## G-06 — Platform lifecycle ledger (governance traceability)

| Field | Value |
|-------|-------|
| Inventory ID | **CBE-INV-0100** (`PROGRESS_LEDGER.md`) |
| Producer | Merged PR attestation rows (human/agent append) |
| Consumer | Coordinators, cross-workstream dependency checks |
| Data authority | Platform reorientation ledger (append-only) |
| Mutation authority | Documentation append via PR; not runtime |
| Deep-audit | **NONE** (governance read-only); CBE consumed for baseline |
| Sequencing | KPI workstream reads Billing P7 **RELEASE_READY** row |

**SHARED_INTERFACE_COVERAGE:** 10/10 rows mapped (6 groups; G-01 spans 3 rows intentionally).