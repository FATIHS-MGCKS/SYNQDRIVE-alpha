# P7 — createWithAdmin transaction participation evidence (2027-01-02)

**Owner:** t59u Step 1 (Option B)  
**Base:** `main` @ `be17db50ca3dcaf0853485a3c021ebc028bbd2ab` (post-#2963)  
**PR:** [#2964](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2964) @ `3502f0c9ea0679c64a0cd9f7eac4c134cb126da6`

## Requirement traceability

| ID | Requirement | Evidence |
|----|-------------|----------|
| F-P7-PG-001 | Caller may pass existing `Prisma.TransactionClient` | `OrganizationsService.createWithAdmin` optional `tx` param |
| Atomicity | Org + user + membership + roles share caller commit/rollback | PG rollback test; commit test |
| Audit | Success audit only after successful commit | Deferred hook; rollback leaves `audit.record` empty |
| F-P7-PG-002 | Advisory email lock in caller tx | Same `acquirePgAdvisoryXactLock` on passed `tx`; concurrent PG test |
| Standalone | Default path unchanged | PG standalone test; unit suite unchanged signature for 3-arg calls |

## Automated tests

| Suite | Command | Notes |
|-------|---------|-------|
| Unit | `npm test -- --runInBand organizations-onboarding-atomic.spec.ts` | Deferred audit + existing onboarding cases |
| PG (opt-in) | `ORG_CREATE_IDENTITY_PG=1` + disposable `DATABASE_URL` | `organizations-create-with-admin-tx-participation.postgres.integration.spec.ts` |

## Implementation touchpoints

- `backend/src/modules/organizations/organizations.service.ts` — `createWithAdmin`, `CreateWithAdminResult`
- `backend/src/modules/organizations/organizations-create-with-admin-tx-participation.postgres.integration.spec.ts`
- `backend/src/modules/organizations/organizations-onboarding-atomic.spec.ts` — deferred audit unit case

## Out of scope (Step 2)

- `prospects/**` saga passing `tx` into `createWithAdmin`
- F-P7-PG-003 idempotent conversion replay (#2962)