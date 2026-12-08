# Billing (SynqDrive SaaS) — Architecture authority (bootstrap, `AUDIT_IN_PROGRESS`)

| Field | Value |
|-------|-------|
| **Logical domain** | **Core** platform (tenant SaaS subscription, metering, Stripe catalog — distinct from Rental booking collections) |
| **Registry coverage status** | `AUDIT_IN_PROGRESS` (from `NOT_STARTED`, 2026-11-22 — P6C2 seal) |
| **Authority-native status** | Bootstrap V0.1 · P1 binding contracts · P2 integrity/atomicity implementation |
| **Production baseline** | P1R `EXPOSURE_FOUND` (sanitized evidence; rollout blocked) |

## Mandatory entry documents (partial)

1. [`AUDIT_MANIFEST.md`](AUDIT_MANIFEST.md)
2. [`contracts/README.md`](contracts/README.md) — **P1 binding target architecture** (pricebook lifecycle, locking, Stripe parity)
3. [`CHANGE_RECORD_P6C2_2026-11-22.md`](CHANGE_RECORD_P6C2_2026-11-22.md)
4. [`CHANGE_RECORD_P1_CONTRACT_2026-12-07.md`](CHANGE_RECORD_P1_CONTRACT_2026-12-07.md)
5. [`evidence/P1_CONTRACT_BASELINE_RECONCILIATION_2026-12-07.md`](evidence/P1_CONTRACT_BASELINE_RECONCILIATION_2026-12-07.md)
6. [`evidence/P1_FINAL_CONTRACT_SEAL_B_G01_G08_2026-12-08.md`](evidence/P1_FINAL_CONTRACT_SEAL_B_G01_G08_2026-12-08.md)
7. Product/commercial policy (cross-cutting): [`../platform-reorientation/evidence/P6C_PRODUCT_ENTITLEMENT_COMMERCIAL_POLICY_RECORD_2026-11-22.md`](../platform-reorientation/evidence/P6C_PRODUCT_ENTITLEMENT_COMMERCIAL_POLICY_RECORD_2026-11-22.md)
8. [`CHANGE_RECORD_P2_INTEGRITY_ATOMICITY_2026-12-08.md`](CHANGE_RECORD_P2_INTEGRITY_ATOMICITY_2026-12-08.md)
9. [`evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md`](evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md)
10. [`evidence/P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md`](evidence/P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md)

## Runtime boundaries (P6C2, repository-confirmed)

- **Commercial terms / subscription dates / purchased limits:** `BillingSubscription` + price books + Stripe mappings (when armed).
- **Operational product access (routes, guards, vehicle activation):** `OrganizationProduct.status` and vehicle grant/access modes — **not** billing resolver gates today.
- **Future direction:** `BillingEntitlementResolver` + projection to `organization_products` (`entitlement-migration.registry.ts`) — **not** sole runtime gate.

## Validation commands (non-exhaustive)

```bash
cd backend && npm test -- billing-product-price.schema
cd backend && bash scripts/test/pricebook-publish-postgres-ci.sh
cd backend && DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/postgres \
  bash scripts/test/vo5b-vehicle-onboarding-postgres-ci.sh
```

Disposable Postgres only; never production URLs.