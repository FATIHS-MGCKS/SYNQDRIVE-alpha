# CBE-P3 — Canonical authority matrix

Resolves **AC-01–AC-05** from `CBE_P2_AUTHORITY_CONFLICT_REGISTER.md`.

## Ownership matrix

| Concern | Data authority | Mutation authority | Policy authority | Consumer |
|---------|----------------|-------------------|------------------|----------|
| SKU / list prices | Pricebook | `PricebookMutationAuthorityService` | Pricebook + OD-006 | SUB assign, STI catalog sync |
| Subscription contract | `BillingSubscription` | SUB `SubscriptionLifecycleService` | SUB + OD-002/005 | UI, Bridge, STI sync |
| Subscription lines | `BillingSubscriptionItem` | SUB lifecycle + assign | SUB | STI items sync |
| Commercial discounts | `BillingDiscount` | SUB discount commands | SUB + OD-003 | STI projection |
| Stripe financial objects | Stripe API + mirrors | STI (provider ops) | OD-005 adapter rules | Webhooks → lifecycle |
| Admin product rows | `OrganizationProduct` | Products assign API | Products catalog | Bridge inputs |
| **Productive access** | **None (derived)** | **None** | **Entitlement Bridge** | `ProductLicenseGuard`, APIs |
| Org billing UX | — | — | SUB | Rental/Master UI |
| Master financial routes | — | — | IAM + OD-007 | Guards on controllers |
| Outbox events | `BillingDomainEventOutbox` | SUB in lifecycle TX | G-01 | STI listener (fixed contract) |

## Conflict resolution

| AC ID | Resolution |
|-------|------------|
| AC-01 | OD-002: assignment ≠ activation; Bridge decides productive access |
| AC-02 | OD-005: webhook adapter → lifecycle commands only |
| AC-03 | OD-001/002: cancel + suspension via Bridge inputs |
| AC-04 | OD-006: catalog sync bound to Pricebook publish; consumer flag separate Owner auth |
| AC-05 | OD-007: granular IAM slugs; no parallel engine |

**No competing mutation path** to `BillingSubscription` commercial fields except SUB lifecycle (and transactional outbox emission in same TX).