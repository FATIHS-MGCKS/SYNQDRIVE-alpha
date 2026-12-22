# PRS-U-P3-002 — implementation evidence

**Unit:** Legacy row mapping + backfill job (dry-run)  
**Base:** `main` @ `b12122d6b91617e4e39bd8b551d9a3e8791a85c5` (post #2890)

## Delivered

| Artifact | Role |
|----------|------|
| `backend/prisma/migrations/20261222180000_prs_p3_u002_legacy_backfill_marker/migration.sql` | M2 marker column + index |
| `backend/src/modules/prospects/prospect-legacy-row-mapper.ts` | Legacy flat → CSV `row_payload` + typed projections |
| `backend/src/modules/prospects/prospects.service.ts` | `backfillLegacyCanonicalProjections({ dryRun })` idempotent job |
| Unit specs | Mapper + dry-run service behavior |

## Semantics

- **Dry-run:** maps each pending row, increments `wouldBackfill`, no transactions.
- **Apply:** per-prospect transaction creates/upserts identity, primary location/contact, optional digital/fleet, admits `LEGACY_BACKFILL` snapshot sequence 1, sets durable identity defaults (`synqdrive.legacy.v1` + `prs-exp-legacy:{id}` when absent), sets `legacy_canonical_backfilled_at`.
- **Skip:** `legacy_canonical_backfilled_at` set, or both `current_admitted_snapshot_id` and `companyIdentity` present.
- **Legacy flat columns:** not dropped or rewritten (M5 deferred).

## Validation

```bash
cd backend && npm run prisma:validate && npx prisma generate
npx jest src/modules/prospects/prospect-legacy-row-mapper.spec.ts src/modules/prospects/prospects-legacy-backfill.spec.ts --runInBand
bash architecture/scripts/validate-module-registry.sh
```