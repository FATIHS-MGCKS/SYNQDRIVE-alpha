# SUB P1 — Dual entitlement plane audit (SUB-A03)

## Planes

| Plane | Data | Gate / read | Mutation |
|-------|------|-------------|----------|
| **Operational** | `OrganizationProduct` | `ProductLicenseGuard` (ACTIVE only for Rental APIs) | `POST admin/products/assign` |
| **Commercial** | `BillingSubscription*` | `BillingEntitlementResolver` (billing UX, summaries) | `MasterSubscriptionController` lifecycle |

HF-004 **confirmed intentional** in policy record; OBS-002/OBS-003 **confirmed structural**, not accidental single-field bugs.

## Mandatory questions

| Question | Verdict |
|----------|---------|
| Product assign commercial, operational, or both? | **Operational** for Rental APIs; commercial assign is separate subscription item API |
| Access without valid contract? | **Yes** — ACTIVE org product suffices for Rental routes (SUB-F-001) |
| Cancelled sub retains productive access? | **Yes** if org product remains ACTIVE (SUB-F-003) |
| Scheduled cancel access until period end? | Billing resolver: **yes** until period end; guard: unchanged (org product) |
| FE vs BE entitlement differ? | **Yes** — MA tabs read different APIs; Rental FE has no unified entitlement client |
| Stripe influences productive access? | **Indirect** only if ops team syncs org product; no automatic revocation |
| Legacy bypass? | HF-011 subscription create; catalog assign (HF-012) |

## Convergence strategies (documentation only)

1. Billing-led projection to `OrganizationProduct` on lifecycle events.
2. Composite guard (ops + contract active).
3. Mutation consolidation for RENTAL/FLEET assign.
4. UI coherence warnings (OBS-006).

`DUAL_ENTITLEMENT_PLANE_VERDICT`: **CONFLICT_DOCUMENTED**  
`PRODUCT_ASSIGNMENT_CONSISTENCY_VERDICT`: **FAIL**  
`POST_CANCELLATION_ACCESS_VERDICT`: **FAIL** (relative to owner acceptance: contract cancel should drive access policy — not enforced).