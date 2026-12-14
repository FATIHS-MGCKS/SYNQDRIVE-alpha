# CBE-P2 — Owner decision register (proposed only)

**Status:** NOT APPROVED — requires explicit Owner authorization.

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

## OD-CBE-P2-003 — Discount → Stripe policy

| Field | Content |
|-------|---------|
| Problem | Local discounts without Stripe coupon attach (RCG-003) |
| Findings | STI-F004; SUB-F-016–019 |
| Options | Always mirror / mirror on activate only / manual finance exceptions |
| Recommended | Mirror on activate with Pricebook authority + 100% test coupons — **proposal** |
| Deferral | Renewal charges incorrect; OBS discount scenarios fail |

## OD-CBE-P2-004 — Payment method UX channel

| Field | Content |
|-------|---------|
| Problem | Portal vs embedded SetupIntent (RCG-004) |
| Findings | STI-F010–011; SUB-F-009, F-022, F-024 |
| Options | Customer Portal only / embedded only / hybrid with consent copy |
| Recommended | Hybrid — portal default, embedded for in-app — **proposal** |
| Deferral | OBS-007/009 blocked |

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

## OD-CBE-P2-007 — Master financial delegate mutations

| Field | Content |
|-------|---------|
| Problem | Delegate can reach financial routes without full policy matrix |
| Findings | STI-F028; SUB-F-023; G-02 |
| Options | Tighten route matrix / separate financial role / audit-only master |
| Recommended | Separate **financial delegate** permission tier — **proposal** |
| Deferral | Compliance and fraud surface |

**OWNER_DECISIONS_REQUIRED:** 7