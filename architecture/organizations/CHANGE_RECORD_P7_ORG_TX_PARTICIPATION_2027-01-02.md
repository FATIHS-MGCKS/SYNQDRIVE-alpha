# CHANGE_RECORD — PRS-P7-001 createWithAdmin transaction participation (2027-01-02)

| Field | Value |
|-------|-------|
| Date | 2027-01-02 |
| PR | [#2964](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2964) (Organizations Step 1 — Owner t59u Option B) |
| Owner | t59u Step 1 — F-P7-PG-001 via caller `Prisma.TransactionClient` participation |

## BEFORE

- `createWithAdmin` always opened its own `prisma.$transaction` and emitted Master Admin onboarding success audit immediately after inner commit.
- Prospect conversion saga (#2962) could not atomically join org onboarding with conversion persistence in one transaction (F-P7-PG-001).

## WHY

Owner-admitted Organizations producer (Option B, t59u): conversion and org onboarding must share one database transaction without compensating deletes or direct Prisma org bypass.

## CHANGE

- Optional fourth argument `tx?: Prisma.TransactionClient` on `createWithAdmin` (existing three-argument callers unchanged).
- When `tx` provided: org + admin user + membership + default roles run on caller client; advisory email lock unchanged; success audit deferred via `emitSuccessAuditAfterCommit` hook on result (caller invokes after outer commit).
- When `tx` omitted: prior standalone behavior (own transaction + immediate success audit).
- Exported `CreateWithAdminResult` / `CreateWithAdminAdminHandoff` types.
- Unit: deferred audit in `organizations-onboarding-atomic.spec.ts`.
- Disposable PG: `organizations-create-with-admin-tx-participation.postgres.integration.spec.ts` (standalone, rollback, commit + deferred audit, concurrent same-email).

## VALIDATION

```bash
cd backend && npm test -- --runInBand organizations-onboarding-atomic.spec.ts
```

Opt-in Postgres:

```bash
ORG_CREATE_IDENTITY_PG=1 \
DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive_org_create_identity_p7_001 \
npm test -- --runInBand organizations-create-with-admin-tx-participation.postgres
```

## NON-EFFECTS

- No `prospects/**` edits (#2962 Step 2 wires saga).
- No migration.
- No workflow / `package.json` / guard-manifest changes.
- Convert endpoint remains `501`.

## EVIDENCE

[`evidence/P7_ORG_TX_PARTICIPATION_IMPLEMENTATION_EVIDENCE.md`](evidence/P7_ORG_TX_PARTICIPATION_IMPLEMENTATION_EVIDENCE.md)