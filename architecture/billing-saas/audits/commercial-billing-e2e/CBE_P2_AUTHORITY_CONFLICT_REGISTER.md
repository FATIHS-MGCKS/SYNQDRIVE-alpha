# CBE-P2 — Authority conflict register

**No target entitlement architecture selected in this phase.**

## Authority inventory reconciled

| Authority | Primary module | Data SSOT | Mutation entry | Stripe role |
|-----------|----------------|-----------|----------------|-------------|
| `BillingSubscription` | rental/billing | Local contract record | `SubscriptionLifecycleService` commands | Mirrored via STI outbound + webhooks |
| `BillingSubscriptionItem` | rental/billing | Line items / SKUs | Assign/change price commands + Pricebook | Catalog + subscription items |
| `BillingDiscount` | rental/billing | Discount applications | `addDiscount` / orchestrator | Coupon attach (STI gap STI-F004) |
| `OrganizationProduct` | products | Product license rows | `admin/products/assign` | **None** (STI-F026 boundary) |
| `ProductLicenseGuard` | products | Enforces license on routes | Guard only | None |
| `BillingEntitlementResolver` | billing | Derived access view | Read/compose | None direct |
| Lifecycle commands | SUB domain | FSM transitions | Lifecycle service | Preconditions + side effects |
| Stripe provider state | STI | `stripe_*` ids, webhooks | Webhook dispatcher, sync listener | External SSOT for payments |

## Documented conflicts (explicit)

| ID | Conflict | Evidence findings | Boundary type | Convergence (future, not decided) |
|----|----------|-------------------|---------------|-------------------------------------|
| AC-01 | Product assign without billing contract alignment | SUB-F-001–003, STI-F026 | **Competing UX expectations** | Owner decision OD-CBE-P2-002 |
| AC-02 | Webhook projection mutates subscription vs lifecycle FSM | STI-F002/F003, SUB-F-006 | **Write path split** | Owner decision OD-CBE-P2-005 |
| AC-03 | License enforcement vs cancelled billing subscription | SUB-F-013–014 | **Policy gap** | OD-CBE-P2-001 |
| AC-04 | Pricebook / catalog v2 vs Stripe catalog consumer | STI-F005/F017, Pricebook P3–P7 | **Release gate** (valid) | OD-CBE-P2-006 |
| AC-05 | Master delegate financial mutations | STI-F028, SUB-F-023 | **Permission vs implementation** | SUB + IAM coordination |

## Valid operational boundaries (not defects)

- **G-03:** `OrganizationProduct` is intentional platform entitlement plane; billing subscription is commercial contract plane (dual-plane until Owner converges).
- **Release gates:** Catalog v2 consumer disabled by default (STI-F005 classification).
- **Outbox identity split:** Documented bug (STI-F003), not an authority boundary.

## STI vs SUB responsibility (integration view)

| Concern | STI boundary | SUB boundary |
|---------|--------------|----------------|
| Webhooks, Stripe SDK, mirrors | **Owns** provider I/O | Consumes projected state via lifecycle |
| Subscription commands, UX FSM | Advises sync hooks | **Owns** command authority |
| Discount business rules | Projects coupons when told | **Owns** definitions / eligibility |
| Tenant billing UI | API contracts | **Owns** workflows |
| Entitlements / guards | Must not silently become SSOT | **Owns** product plane audit |