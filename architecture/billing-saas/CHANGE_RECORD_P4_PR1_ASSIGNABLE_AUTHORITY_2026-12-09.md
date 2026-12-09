# Change record — P4-PR1 assignable price-version authority

| Field | Value |
|-------|-------|
| Date | 2026-12-09 |
| Phase | P4-PR1 |
| Branch | `cursor/billing-p4-assignable-42a5` |
| Base | `main` @ `87bc9e6b3f3d2e47072c71b83ecd46186f849ce0` |

## Change

Introduces canonical `PriceVersionAssignabilityService.assertPriceVersionAssignable` and wires subscription assignment paths (`SubscriptionLifecycleService`, `BillingSubscriptionAdminService.selectPriceVersion`) to enforce RC-14 / OWN-10 eligibility (published ACTIVE, window, priced tiers, no `cancelled_at`).

Adds disposable PG suite `pricebook-p4-assignable.postgres.integration` and HTTP assignment characterization spec.

## Non-effects

- No transactional assignment outbox changes (P4-PR2).
- No HTTP draft DELETE enablement (P4-PR3).