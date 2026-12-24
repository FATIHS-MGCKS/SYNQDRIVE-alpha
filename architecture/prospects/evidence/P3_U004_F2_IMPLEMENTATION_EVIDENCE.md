# PRS-U-P3-004-F2 — implementation evidence

**Unit:** PRS-U-P3-004-F2 — Prospect soft-archive (DELETE contract)  
**Follow-up to:** PRS-U-P3-004 / review finding P3-U004-F2  
**Base:** `main` @ `d8bec9330` (post #2901 billing merge)

## Scope delivered

| Area | Change |
|------|--------|
| Prisma `Prospect` | nullable `archivedAt`, `archivedByUserId`, index on `archivedAt` |
| Migration | `20261224103000_prs_p3_u004_f2_prospect_archive_columns` — additive only |
| `ProspectsService.deleteAdmin` | Sets archive fields; idempotent when already archived; no `prospect.delete` |
| Active filters | `archivedAt: null` on list/cursor/detail/findById/update/convert reads |
| `ProspectsController.delete` | `MASTER_PROSPECTS_RETENTION_ADMIN`; per-route `@RequireMasterAdminMfa`; passes `req.user?.id` |
| `platform-dashboard.service.ts` | `prospect.count({ where: { archivedAt: null } })` |
| Tests | Unit, HTTP/security, static no-hard-delete guard, migration safety, disposable PG integration |

## Explicit non-goals

- Frontend delete wiring, P7-005 retention orchestration on delete, restore/purge/anonymize routes
- Production migration apply / deploy
- `PROGRESS_LEDGER.md` mutation (MOI layer-a fragment only)

## Validation (local)

```bash
cd backend && npx prisma generate
npm test -- --testPathPatterns='prospects-(admin-crud|no-hard-delete|archive-migration|delete-admin|catalog-admin-audit|platform-permission)' --runInBand
```

Disposable PostgreSQL (optional):

```bash
PRS_P3_ADMIN_POSTGRES_INTEGRATION=1 DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/prs_p3_u010_local?schema=public npm test -- prospects-delete-admin.postgres.integration --runInBand
```