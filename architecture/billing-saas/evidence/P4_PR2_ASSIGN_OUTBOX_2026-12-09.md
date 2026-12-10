# P4-PR2 assignment outbox — evidence

## Scope

- F03 transactional `SUBSCRIPTION_CHANGED` on immediate assignment (`selectPriceVersion` via `handlerInTransaction`).
- S-6 scheduled execution via durable `billing_commands` + executor worker.
- `SCHEDULED_ASSIGNMENT_STALE` → `BillingCommandStatus.FAILED`, no `billing.primary` delivery on failure.

## Tests

| Artifact | Covers |
|----------|--------|
| `pricebook-p4-assign-outbox.postgres.integration` | F03 atomic item + outbox; S-6 stale execution |
| `subscription-lifecycle.service.spec` | Lifecycle ctor / regression |
| `billing-subscription-admin.service.spec` | Admin wiring regression |

## Deferred

- P4-PR3 — HTTP DELETE + startup attestation