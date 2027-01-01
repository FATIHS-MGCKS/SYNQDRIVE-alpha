# CHANGE_RECORD — PRS-P7-001 createWithAdmin identity producer (2027-01-01)

| Field | Value |
|-------|-------|
| Date | 2027-01-01 |
| PR | [#2963](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2963) (producer — unblocks #2962 Step 2) |
| Owner | S-P7-004 Option A (t58u) |

## BEFORE

- `buildOrganizationCreateInput` omitted `vatId`, `legalCompanyName`, `zip`.
- PRS #2962 applied `applyConversionOrganizationIdentityPatch` (direct `tx.organization.update`) — Supervisor S-P7-004 block.

## WHY

Owner-admitted Organizations producer (Option A) so identity persists atomically at insert; consumers use port-only `createWithAdmin`.

## CHANGE

- `OrganizationsService.buildOrganizationCreateInput` + `optionalOrgCreateString` persist optional identity fields on `organization.create` inside existing `createWithAdmin` transaction.
- **Preserved:** default `PENDING` status, advisory email lock, roles provisioning contract, public method signatures.
- Disposable PG integration: `organizations-create-identity.postgres.integration.spec.ts` (7 env-gated cases; conversion PENDING supplement via `testing/organizations-duplicate-check-conversion-pending-supplement.harness.ts`).

## VALIDATION

```bash
cd backend && npm test -- --runInBand organizations-onboarding-atomic.spec.ts
```

Opt-in Postgres:

```bash
ORG_CREATE_IDENTITY_PG=1 \
DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive_org_create_identity_p7_001 \
npm test -- --runInBand organizations-create-identity.postgres
```

## NON-EFFECTS

- No `prospects/**` edits; convert remains `501` until #2962 remediation merges.
- No migration (columns exist).
- No workflow / `package.json` / guard-manifest changes.

## EVIDENCE

[`evidence/P7_ORG_CREATE_IDENTITY_IMPLEMENTATION_EVIDENCE.md`](evidence/P7_ORG_CREATE_IDENTITY_IMPLEMENTATION_EVIDENCE.md)