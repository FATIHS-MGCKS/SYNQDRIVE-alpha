# Billing SaaS — binding architecture contracts (P1)

| Field | Value |
|-------|-------|
| **Status** | **BINDING** for implementation phases P2–P7 (owner-reviewed) |
| **Predecessor** | P0 audit `SYNQDRIVE_MASTER_BILLING_PRICEBOOK_DRAFT_LIFECYCLE_AND_STRIPE_AUTHORITY_P0_AUDIT` |
| **Audit baseline SHA** | `1f8e09136a367354eb57c309d3b20152e50e30f5` |
| **Contract authorship SHA** | recorded in [`../evidence/P1_CONTRACT_BASELINE_RECONCILIATION_2026-12-07.md`](../evidence/P1_CONTRACT_BASELINE_RECONCILIATION_2026-12-07.md) |
| **Owner decisions** | OWN-01 … OWN-12 (see master contract §1) |

These documents **extend** the existing [`billing-saas`](../README.md) authority. They do **not** create a parallel module. Implementation MUST NOT weaken PR #2543 publish regression protections.

## Mandatory reading order

1. [`P1_TARGET_ARCHITECTURE_CONTRACT.md`](P1_TARGET_ARCHITECTURE_CONTRACT.md) — index, authority, owner validation, state machine summary
2. [`PRICE_VERSION_LIFECYCLE_AND_COMMANDS.md`](PRICE_VERSION_LIFECYCLE_AND_COMMANDS.md)
3. [`TRANSACTION_LOCKING_AND_CONCURRENCY.md`](TRANSACTION_LOCKING_AND_CONCURRENCY.md)
4. [`DRAFT_DELETION_AND_VERSION_ALLOCATION.md`](DRAFT_DELETION_AND_VERSION_ALLOCATION.md)
5. [`DATABASE_HISTORICAL_INTEGRITY.md`](DATABASE_HISTORICAL_INTEGRITY.md)
6. [`SUBSCRIPTION_PRICE_ASSIGNMENT.md`](SUBSCRIPTION_PRICE_ASSIGNMENT.md)
7. [`STRIPE_PRICE_PARITY.md`](STRIPE_PRICE_PARITY.md)
8. [`STRIPE_SYNCHRONIZATION_LIFECYCLE.md`](STRIPE_SYNCHRONIZATION_LIFECYCLE.md)
9. [`FRONTEND_AND_I18N_TARGET.md`](FRONTEND_AND_I18N_TARGET.md)
10. [`PRODUCTION_RISK_ASSESSMENT_PROTOCOL.md`](PRODUCTION_RISK_ASSESSMENT_PROTOCOL.md)
11. [`P0_FINDING_RESOLUTION_MATRIX.md`](P0_FINDING_RESOLUTION_MATRIX.md)
12. [`IMPLEMENTATION_PHASES_P2_P7.md`](IMPLEMENTATION_PHASES_P2_P7.md)
13. [`MANDATORY_ACCEPTANCE_MATRIX.md`](MANDATORY_ACCEPTANCE_MATRIX.md)

## Validation

```bash
bash architecture/scripts/validate-module-registry.sh
```

Contract prose is reviewed in PR; automated schema validation for contracts is **NOT_STARTED** (future graph hook).