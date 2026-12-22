# PRS — change ledger (append-only)

| When (UTC) | Unit | Change | Expected effect | Validation |
|------------|------|--------|-----------------|------------|
| 2026-12-22 | PRS-U-P3-001 | Additive Prisma models: canonical research relations + `ProspectResearchSnapshot` (immutable `row_payload` + typed projections); extend `Prospect` CRM fields (`lock_version`, durable identity, assignment, admitted snapshot pointer). Migration `20261222153000_prs_p3_u001_canonical_prospect_research_models`. | M1 baseline per [`MIGRATION_AND_RECOVERY_PLAN.md`](MIGRATION_AND_RECOVERY_PLAN.md); legacy API unchanged; no backfill yet. | `npm run prisma:validate`; migration applies on disposable PG in CI. |