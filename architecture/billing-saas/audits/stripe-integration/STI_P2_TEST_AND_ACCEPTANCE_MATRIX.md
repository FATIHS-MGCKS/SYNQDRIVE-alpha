# STI-P2 — Test and joint acceptance matrix

**Package:** STI-PLAN-A07  
**Joint authority:** `CBE_P3_JOINT_ACCEPTANCE_ARCHITECTURE.md`

## Evidence tiers

| Tier | Use |
|------|-----|
| UNIT | Pure mapping, validators |
| MOCKED_INTEGRATION | Stripe SDK mocked |
| POSTGRES_INTEGRATION | Outbox, dedup, adapter |
| CONTRACT | CAT-01–03, `cbe-provider-sync-schemas.v1` |
| GENUINE_STRIPE_TEST_MODE | Required for financial certification |
| PRODUCTION_READ_ONLY | Historical symptom validation (Owner-authorized, separate from Test Mode writes) |

Mocks **cannot** substitute for required Genuine Stripe Test Mode scenarios.

## Mandatory scenarios (STI-owned or joint)

| ID | Scenario | Findings | Tier |
|----|----------|----------|------|
| JA-STI-01 | 100% discount commercial subscription | F004 | Test Mode |
| JA-STI-02 | Renewal after discount expiry | F004 | Test Mode |
| JA-STI-03 | Payment method setup (success/abandon/fail) | F010,F020 | Test Mode |
| JA-STI-04 | Invoice list/detail/PDF mirror | F012–F015 | Test Mode + integration |
| JA-STI-05 | Duplicate webhook delivery | F006,F007 | Postgres + Test Mode |
| JA-STI-06 | Payment failure → SUB evidence (no STI suspend) | F016, OPD-01 | Joint Test Mode |
| JA-STI-07 | Webhook loop prevention | F002 | Postgres integration |
| JA-STI-08 | aggregateId outbox consumer | F003 | Postgres integration |
| JA-STI-09 | Discount projection fail-closed | F004, OPD-03 | Test Mode |
| JA-STI-10 | Catalog dry-run (no OPD-04 prod) | F005,F023 | Test Mode |

## Test types per implementation PR

See `STI_P2_EXECUTION_PHASE_REGISTER.json` → `implementationPullRequests[].tests`.

## Security / authorization regression

- Tenant isolation on all STI billing routes
- Financial permission guards unchanged semantics (OD-007)
- No cross-org Stripe customer id reuse

## Performance / resilience

- Webhook burst dedup
- DLQ replay does not double-charge (idempotency)

## Test data inventory

- Document Stripe Test Mode objects created per scenario in cert run log
- Cleanup job or explicit teardown in harness (PR-024)

## SUB joint acceptance

Bundles C/D/F per CBE-P3 joint architecture — STI provides provider evidence artifacts; SUB signs commercial outcomes.