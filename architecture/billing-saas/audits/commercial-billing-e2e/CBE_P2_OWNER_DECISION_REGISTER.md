# CBE-P2 — Owner decision register (proposed only)

**Status:** **PROPOSED_NOT_APPROVED** — requires explicit Owner authorization.  
**OWNER_DECISIONS_APPROVED:** 0

## OD-CBE-P2-001 — Entitlement convergence model

| Field | Content |
|-------|---------|
| Problem | Dual plane: `OrganizationProduct` vs `BillingSubscription` (RCG-002, AC-01, AC-03) |
| Findings | SUB-F-001–003, F-013–014; STI-F026 |
| Options | (A) Billing subscription SSOT for product access (B) Product plane SSOT with billing as payment (C) Explicit bridge service with declared precedence |
| Pros/cons | (A) simpler enforcement / breaks catalog independence (B) preserves catalog / complex cancel (C) clearest / most engineering |
| Security/financial | Wrong choice → free productive access or wrongful lockout |
| Recommended | **(C)** with documented precedence rules — **proposal only** |
| Dependencies | IAM, ProductLicenseGuard, lifecycle cancel |
| Deferral | Blocks SUB-P2 entitlement fixes and KPI truthfulness |

## OD-CBE-P2-002 — Product assign preconditions

| Field | Content |
|-------|---------|
| Problem | Assign product without valid billing contract |
| Findings | SUB-F-001–003 |
| Options | Hard block / warn-only / async remediation job |
| Recommended | **Hard block** for paid products; warn for free trials — **proposal** |
| Deferral | Continued revenue leakage risk |

## OD-CBE-P2-003 — Discount ↔ Stripe synchronization policy (full lifecycle)

| Field | Content |
|-------|---------|
| Problem | Local `BillingDiscount` lifecycle is not consistently projected to Stripe coupons/subscription discounts (RCG-003); affects commercial truth at renewal |
| Findings | STI-F004; SUB-F-016–019; OBS-005; SC-04–06 |
| Scope (must decide for each) | **Creation** (coupon definition), **activation** on subscription, **modification** after activation, **removal**, **expiry** (`validTo`), **paid renewal** after 100% or promotional periods |
| Options | (A) Full bidirectional lifecycle mirror on each state change (B) Mirror on activate + scheduled expiry job + manual finance exception path (C) Finance-owned Stripe coupons with read-only mirror (D) Local-only discounts with explicit “no Stripe renewals” product rule (disallows paid SaaS renewals) |
| Advantages | (A) strongest financial parity (B) balances automation + ops (C) minimizes engineering / shifts ops burden (D) simplest code / breaks Stripe billing |
| Disadvantages | (A) highest complexity & Pricebook coupling (B) edge cases on mid-cycle modify (C) drift risk (D) incompatible with OBS-005 / Test Mode acceptance |
| Security/financial | Wrong policy → $0 renewals, double discounts, or charged after promised 100% window |
| Recommended | **(B)** with explicit modify/remove hooks — **proposal only**; must align with Pricebook mutation authority |
| Dependencies | OD-CBE-P2-006 (catalog consumer), Pricebook P3–P7, STI orchestrator, SUB discount commands |
| Deferral | JA-OBS-005, JA-SC-04–06 blocked |

## OD-CBE-P2-004 — Payment method UX channel

| Field | Content |
|-------|---------|
| Problem | Portal vs embedded SetupIntent (RCG-004) |
| Findings | STI-F010–011; SUB-F-009, F-022, F-024 |
| Options | Customer Portal only / embedded only / hybrid with consent copy |
| Recommended | Hybrid — portal default, embedded for in-app — **proposal** |
| Deferral | OBS-007 (MA PM), OBS-010 (org Add PM) blocked |

## OD-CBE-P2-005 — Webhook write authority

| Field | Content |
|-------|---------|
| Problem | Inbound Stripe updates bypass lifecycle FSM (RCG-001) |
| Findings | STI-F002/F003; SUB-F-006 |
| Options | Lifecycle-only writes / webhook adapter commands / read-only projection table |
| Recommended | **Webhook adapter issues lifecycle commands** (no direct Prisma patch) — **proposal** |
| Deferral | Data drift and duplicate sync |

## OD-CBE-P2-006 — Catalog v2 consumer arm timing

| Field | Content |
|-------|---------|
| Problem | `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` gate |
| Findings | STI-F005/F017/F023; Pricebook plan |
| Options | Arm with Pricebook P_x milestone / early test orgs / remain off |
| Recommended | Remain off until Pricebook certified milestone — **proposal** |
| Deferral | Premature Stripe catalog divergence |

## OD-CBE-P2-007 — Master billing delegate and financial mutation authority

| Field | Content |
|-------|---------|
| Problem | `master-billing` delegate may reach financial mutation routes without a complete, granular policy matrix (G-02, RCG-010) |
| Findings | STI-F028; SUB-F-023; SUB-F-014 (related guard surfaces); G-02 |
| Prerequisite evaluation | **Reuse existing IAM Permission Engine** and platform permission catalog (`master-billing`, MFA policy, future granular slugs) before inventing a parallel “role” system |
| Options | (A) **Extend** existing permissions with granular financial slugs (discount write, cancel, PM admin, invoice refund) on current IAM engine (B) New composite “FinancialDelegate” role **implemented as** permission bundle in same engine (C) Hard-coded route allowlist only (no IAM extension) (D) Audit-only master billing (read mutations forbidden) |
| Advantages | (A)/(B) consistent with Users & Invites authority (C) fast / brittle (D) safest / may block ops |
| Disadvantages | (A) requires IAM + billing route audit (B) naming risk if not mapped to engine (C) bypass risk (D) operational friction |
| Security/financial | Under-delegation → fraud; over-delegation → lockout |
| Recommended | **(A)** — add granular permissions on **existing** IAM Permission Engine; avoid new authority store — **proposal only** |
| Dependencies | Users & Invites module, `MasterBillingGuard`, billing controller route inventory |
| Deferral | SC-14, MA discount/cancel flows remain ambiguous for delegates |

**OWNER_DECISIONS_REQUIRED:** 7