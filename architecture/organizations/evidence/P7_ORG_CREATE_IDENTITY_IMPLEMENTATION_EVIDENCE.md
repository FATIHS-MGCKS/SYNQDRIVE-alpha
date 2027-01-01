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

## Integration scenarios (`ORG_CREATE_IDENTITY_PG=1`) — 7 cases

1. Atomic persistence of `vatId`, `legalCompanyName`, `zip` with `PENDING` status.
2. Rollback when role provisioning fails — no org row, no orphan user, no partial identity.
3. Retry with same admin email → `ConflictException`, single org (consumer retry idempotency).
4. Concurrent `createWithAdmin` with same company identity + same admin email → one org, full identity on row.
5. AF-004 Phase A: after `createWithAdmin` + flip to `ACTIVE`, vanilla `check({ vatId })` → `MATCH_UNIQUE` (proves persisted VAT on eligible row).
6. Conversion path: PENDING row invisible to vanilla AF-004; `duplicateCheckForConversionInTransaction` harness (same semantics as PRS adapter) → `MATCH_UNIQUE` on persisted VAT.
7. Legal-name-only → `MATCH_AMBIGUOUS` (weak); `legalCompanyName` + `address.postalCode` (stored `zip`) → strong `MATCH_UNIQUE`.

## Commands

```bash
cd backend && npm test -- --runInBand organizations-onboarding-atomic.spec.ts

ORG_CREATE_IDENTITY_PG=1 \
DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive_org_create_identity_p7_001 \
npm test -- --runInBand organizations-create-identity.postgres
```

## Worker run attestation

- Unit: `organizations-onboarding-atomic.spec.ts` — 6/6 pass.
- PG opt-out (CI default): 7 tests skipped.
- PG opt-in (remediation after Grok FAIL): `artifacts/p7-org-create-identity-pg-optin-remediation.log` — **7/7 pass** on loopback `synqdrive_org_create_identity_p7_001` (`prisma db push`).
