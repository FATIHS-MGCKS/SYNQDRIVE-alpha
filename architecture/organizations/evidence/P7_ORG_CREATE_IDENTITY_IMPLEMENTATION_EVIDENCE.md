# P7 — createWithAdmin identity producer evidence (2027-01-01)

**PR:** [#2963](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2963)  
**Implementer (distinct Organizations):** `bc-cba32bd0`  
**Base:** `main@7c841aced01b2cbaaa122f6906e0bfd38e49d4f6`

## Artifacts

| Path | Purpose |
|------|---------|
| `backend/src/modules/organizations/organizations.service.ts` | `optionalOrgCreateString` + identity on create |
| `backend/src/modules/organizations/organizations-onboarding-atomic.spec.ts` | Unit coverage |
| `backend/src/modules/organizations/organizations-create-identity.postgres.integration.spec.ts` | Disposable PG (opt-in) |
| `backend/src/modules/organizations/testing/org-create-identity-disposable-postgres-preflight.ts` | Loopback guard |

## Integration scenarios (`ORG_CREATE_IDENTITY_PG=1`)

1. Atomic persistence of `vatId`, `legalCompanyName`, `zip` with `PENDING` status.
2. Rollback when role provisioning fails — no org row, no orphan user, no partial identity.
3. Retry with same admin email → `ConflictException`, single org (consumer retry idempotency).
4. Concurrent `createWithAdmin` with same company identity + same admin email → one org, full identity on row.
5. AF-004 `duplicateCheck` `MATCH_UNIQUE` on persisted VAT and legal name.

## Commands

```bash
cd backend && npm test -- --runInBand organizations-onboarding-atomic.spec.ts

ORG_CREATE_IDENTITY_PG=1 \
DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive_org_create_identity_p7_001 \
npm test -- --runInBand organizations-create-identity.postgres
```

## Worker run attestation (2027-01-01)

- Unit: `artifacts/p7-org-create-identity-unit-test.log` — 6/6 pass.
- PG opt-out (CI default): `artifacts/p7-org-create-identity-pg-test.log` — 5 tests skipped.
- PG opt-in on cloud worker: no loopback PostgreSQL (docker daemon absent); operator must run opt-in command against migrated disposable DB (same pattern as `ORG_DUPLICATE_CHECK_PG`).
