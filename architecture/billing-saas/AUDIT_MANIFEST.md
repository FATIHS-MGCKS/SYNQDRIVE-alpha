# Billing (SynqDrive SaaS) — Audit Manifest

| Field | Value |
|-------|-------|
| MODULE | Billing (SynqDrive SaaS) |
| MODULE_SLUG | `billing-saas` |
| AUDIT_STARTED_AT | 2026-11-22 (P6C2 evidence & governance seal) |
| REGISTRY_STATUS_AT_START | `NOT_STARTED` |
| REGISTRY_STATUS_AT_END | `AUDIT_IN_PROGRESS` |
| AUDIT_MODE | Repository bootstrap + disposable Postgres evidence index |
| PRODUCTION_BASELINE | P1R owner-authorized read-only 2026-12-08: `EXPOSURE_FOUND`; sanitized evidence retained |
| P1_CONTRACT | **REGISTERED** 2026-12-07 — [`contracts/`](contracts/) (implementation binding P2–P7) |
| P2_IMPLEMENTATION | Integrity/atomicity backend branch; production rollout **BLOCKED** |

## Scope (repository, confirmed)

| Surface | Path / evidence |
|---------|-----------------|
| Nest module | `backend/src/modules/billing/` |
| Stripe catalog & subscriptions | `BillingCatalogProduct`, `BillingSubscription`, migrations `20260715190000_*` |
| Vehicle registry → billing bridge | `vo5b-registry-billing-bridge.postgres.integration.spec.ts` |
| Master Admin billing UI | `frontend/src/master/` (billing navigation) |
| Entitlement migration registry | `entitlement-migration.registry.ts` (forward-looking; not runtime gate) |
| P2 pinned mutation authority | `PricebookMutationAuthorityService` (`pg.PoolClient`, raw lock namespace) |
| P2 schema guard | migration `20261208110000_billing_pricebook_p2_integrity_atomicity` |
| P2 evidence | [`evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md`](evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md) |

## Promotion gate

`AUTHORITY_ACTIVE` **not** claimed. Required before promotion: complete `CURRENT_STATE.md`,
Production billing reconciliation/scheduler completeness beyond the bounded P1R assessment,
contradictions/gaps ledger, complete validation command matrix, and mandatory detailed
registry section.