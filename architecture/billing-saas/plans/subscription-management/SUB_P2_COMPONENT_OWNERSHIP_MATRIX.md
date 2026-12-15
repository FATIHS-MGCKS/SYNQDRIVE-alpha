# SUB-P2 — Component ownership matrix

Authoritative baseline: `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`, `CBE_P3_COMPONENT_OWNERSHIP_MATRIX.md`.

## SUB implements (exclusive)

| Component | Path scope | Notes |
|-----------|------------|-------|
| Lifecycle command ingress | `backend/src/modules/billing/subscription-lifecycle.service.ts`, `domain/subscription-lifecycle.ts`, lifecycle command module | OD-005 |
| Legacy bypass removal | `billing.controller.ts`, `billing.service.ts` | PR-003 |
| Subscription-changed outbox | `domain/billing-outbox.ts`, `events/billing-event.publisher.ts` | UUID aggregateId |
| CBE contract generation | `architecture/billing-saas/contracts/cbe/**`, `backend/.../contracts/cbe/**` | SUB owns barrel |
| EntitlementBridgeService | `billing-entitlement-resolver.service.ts`, new bridge module | OD-001 |
| Conditional activation | `products.service.ts`, `master-subscription.controller.ts` | OD-002; not Pricebook mutation |
| Commercial discount SSOT | `billing-subscription-admin.service.ts`, `discount-*.ts` | OD-003; emits projection commands |
| Grace / dunning / free-license | new `dunning/`, `free-license/` under billing | OPD-01/02 |
| Master + tenant billing UI | `frontend/src/master/**` billing, `frontend/src/**/BillingTab.tsx`, Contract drawer | Nine locales PR-046 |
| Billing IAM enforcement | billing controllers + guards | OD-007; slugs owned by IAM |
| Application E2E | `frontend/e2e/**/billing/**` | SUB-owned acceptance |

## STI implements (SUB must not duplicate)

| Component | Path scope |
|-----------|------------|
| StripeWebhookLifecycleAdapter | `stripe-webhook*.ts`, adapter module |
| BillingStripeSyncListener | `events/billing-stripe-sync.listener.service.ts` |
| StripeDiscountProjectionService | STI discount projection module |
| Invoice / PM mirror ingest | `stripe-invoice-mirror.service.ts`, `stripe-payment-method.service.ts` |
| SetupIntent / Portal provider routes | STI REST routes |
| Catalog projection worker | STI PR-022 (OPD-04 prod arm separate) |

## Peer authorities (integration only)

| Authority | Owner | SUB role |
|-----------|-------|----------|
| Pricebook mutation | Pricebook authority | Consume published releases only |
| IAM slug definitions | Users & Invites | Enforce on billing actions |
| Products registry | Products module | Guards consume Bridge |
| Billing KPI | Protected KPI plan | No silent KPI formula changes (OPD-05) |

**`DUPLICATE_COMPONENT_IMPLEMENTATIONS_PLANNED`:** NONE