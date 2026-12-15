# CBE-P3 — Coordinated target architecture (STI + SUB)

**Phase:** CBE-P3 | **Implementation:** NOT authorized | **Owner decisions:** 7/7 approved

## Purpose

Binding **target architecture** for future STI-P2 and SUB-P2 **master planning** (not execution). Resolves CBE-P2 authority conflicts without new data authorities.

## Architecture pillars (decision-aligned)

| Pillar | Owner decision | Primary artifact |
|--------|----------------|------------------|
| Productive access | OD-001, OD-002 | `CBE_P3_ENTITLEMENT_BRIDGE_ARCHITECTURE.md` |
| Commercial lifecycle | OD-005 | `CBE_P3_COMMERCIAL_LIFECYCLE_ARCHITECTURE.md` |
| Provider sync | OD-005 | `CBE_P3_PROVIDER_SYNC_CONTRACT.md` |
| Discounts & pricing | OD-003, OD-006 | `CBE_P3_DISCOUNT_AND_PRICING_ARCHITECTURE.md` |
| Payments & invoices | OD-004 | `CBE_P3_PAYMENT_AND_INVOICE_ARCHITECTURE.md` |
| Surfaces & IAM | OD-004, OD-007 | `CBE_P3_FRONTEND_AND_IAM_ARCHITECTURE.md` |
| Shared interfaces | G-01–G-06 + STI facets | `CBE_P3_SHARED_INTERFACE_CONTRACTS.md` |
| Execution order | — | `CBE_P3_DEPENDENCY_AND_EXECUTION_GRAPH.md` |

## Non-goals (explicit)

- No runtime code, migrations, Stripe writes, production deploy, feature-flag arm, or permission grants.
- No change to admitted Pricebook P3–P7, Dashboard V2, or Billing KPI plan documents.
- No STI-P2 / SUB-P2 implementation admission.

## Data authority summary

| Domain | SSOT | Mutations |
|--------|------|-----------|
| Product catalog rows | Products / `OrganizationProduct` | Products assign (administrative) |
| Commercial contract | `BillingSubscription` + items | SUB lifecycle commands only |
| Productive access decision | **Entitlement Bridge** (computed policy, no third store) | Derived; inputs from catalog + contract + flags |
| Discount intent | SUB `BillingDiscount` | SUB commands |
| Stripe coupons/discounts | Stripe (financial) | STI projection commands from SUB |
| Stripe customer/sub/invoice | Stripe + local mirrors | STI adapters; lifecycle via SUB |
| Pricebook | Pricebook mutation authority | Existing P2+ gates |
| Permissions | IAM Permission Engine | Users & Invites grants |

## Handoffs

- **STI:** `CBE_P3_STI_MASTER_PLAN_HANDOFF.md`
- **SUB:** `CBE_P3_SUB_MASTER_PLAN_HANDOFF.md`

## Traceability

- **58** findings → `CBE_P3_FINDINGS_ARCHITECTURE_TRACEABILITY.json`
- Acceptance → `CBE_P3_JOINT_ACCEPTANCE_ARCHITECTURE.md`
- Unresolved policy → `CBE_P3_OPEN_POLICY_DECISIONS.md`