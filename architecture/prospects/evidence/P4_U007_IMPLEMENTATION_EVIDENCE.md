# PRS-U-P4-007 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P4-007 |
| Branch | `cursor/prs-u-p4-007-import-batches-53d8` |
| Base | `main` @ `3e12d6343e8d39ae186fbf733e68ae15bf0d3e9e` (#2930 merge) |
| Owner OD | PRS-OD-014 |
| PR | [#2934](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2934) |
| Merge | `8fee6883d8de273213592ab2ffae97f3a7dc8e05` · certified HEAD `7b97ee293e6b584463412d93004225ab3ae65ff5` |
| Status | **MERGED** (fold attestation into PRS-U-P4-008 #2935+ post-merge reconcile) |
| Scope tier | T0 — `ProspectImportBatch` / `ProspectImportRow` Prisma + confirm durable idempotency + `GET …/import/batches` |

## Scope delivered

| Item | Detail |
|------|--------|
| Prisma | Additive `ProspectImportBatch` + `ProspectImportRow`; migration `20261226210000_prs_p4_u007_import_batch_tables` |
| Confirm | `ProspectsResearchCsvImportConfirmService` persists batch + row outcomes; durable replay on `Idempotency-Key` (DB authoritative); in-memory map removed |
| Preview | `contentSha256` stored with in-memory preview for batch content-hash linkage |
| History | `GET /api/v1/admin/prospects/import/batches` — cursor pagination, `MASTER_PROSPECTS_IMPORT` |
| Folded reconciliation (#2930 post-merge) | Local ledger `PRS-P4-U006-MERGED` + `PRS-P4-U007` IN_PROGRESS; U006 evidence MERGED attestation; MOI fragments + MCE reconcile admission |
| Redis HTTP replay | **Deferred** — no shared prospects Redis idempotency helper wired; durable PostgreSQL replay is authoritative across replicas (per kickoff) |
| Idempotency (remediation) | Single `$transaction` wraps batch reservation + row admission + `COMMITTED` finalize — no `FAILED` batch after committed prospects; see `IR-P4007-IDEM-001` closure |
| T2 companion | [`P4_U007_T2_DI_COMPANION_ADMISSION.md`](P4_U007_T2_DI_COMPANION_ADMISSION.md) — shared-auth DI stubs for `IR-P4007-T2-001` |

## Out of scope

PG round-trip integration tests beyond disposable PG idempotency/history (P4-008), frontend import/history UI (P5-005), BullMQ worker, deploy.

## Validation (local)

```bash
cd backend && npx prisma generate && npx prisma validate
cd backend && npx jest src/modules/prospects/prospects-research-csv-import-confirm.service.spec.ts \
  src/modules/prospects/prospects-import-batches.http-security.spec.ts \
  src/modules/prospects/prospects-import-batch.postgres.integration.spec.ts \
  src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts \
  src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts \
  --runInBand --no-coverage
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
```

Reconcile admission: [`a0bb2711-007c-4202-9379-fbe16c992418.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/a0bb2711-007c-4202-9379-fbe16c992418.json) (`ledger_base_sha` = `3e12d6343e8d39ae186fbf733e68ae15bf0d3e9e`).

## Independent review

**MERGED attestation** — distinct Grok 4.7 PASS (Library [`docs/prs-u04007-final-independent-review-grok47-rr2.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u04007-final-independent-review-grok47-rr2.md), `bc-46244df3`; rr1 HOLD historical). §30.7: https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2934#issuecomment-8107751940

## i18n

No user-facing product copy (Master Admin backend only). No translation keys added.