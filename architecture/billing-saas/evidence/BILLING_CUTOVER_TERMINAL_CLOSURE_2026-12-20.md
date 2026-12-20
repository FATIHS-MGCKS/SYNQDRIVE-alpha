# Billing pricebook cutover — terminal closure implementation

| Field | Value |
|-------|-------|
| Date | 2026-12-20 |
| PR | #2854 branch `cursor/billing-cutover-prep-19e7` |
| Production mutations | **None** |

## Closure items (this change set)

| # | Requirement | Implementation |
|---|-------------|----------------|
| 1 | External barrier vs old binaries | Nginx snippet + enable/disable/verify scripts; DSRG evidence |
| 2 | Fail-closed canonical rolling | `vps-deploy-release.sh` interlock + P2–P5 manifest + first-cutover env flag |
| 3 | Hardened shutdown verification | HOLD exit 47; legacy mutators manifest; port checks |
| 4 | Full non-rolling lifecycle | `vps-billing-pricebook-cutover-release.sh` phases P0–P4 + P4B16 hooks |
| 5 | Hardened preflight | `prisma migrate status` → FAIL; maintenance preflight mode |
| 6 | CI | Appended to `pricebook-publish-postgres-ci.sh` (no new workflow file — i18n authority gate) |
| 7 | Runbook | `BILLING_PRICEBOOK_CONTROLLED_CUTOVER_RUNBOOK.md` (this tree) |

## Backup restore rehearsal

- Script: `backend/scripts/test/billing-pricebook-cutover-backup-restore-rehearsal.sh`
- Pattern: disposable PostgreSQL, `prisma migrate deploy`, `pg_dump \| gzip`, restore to second DB, compare `_prisma_migrations` row counts.
- **Not** a production restore attestation — greenfield CI rehearsal only (`BACKUP_RESTORE_VERIFIED` remains drill-gated).

## Explicit non-claims

- No production deploy, nginx reload, or env mutation by agents.
- `CUTOVER_EXECUTION_READY` / Owner gates unchanged until Owner-authorized rehearsal on VPS.