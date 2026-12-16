# P7-PR1 — Historical schema expand + contracts

| Field | Value |
|-------|-------|
| Inventory | P7-PR1 |
| Acceptance | **P7-HIS-01**, **P7-MIG-01**, **P7-MIG-02** |
| Predecessor | P6-PR3+ (P6 phase exit **GATE_PHASE_P6_EXIT** on `main`) |
| Governance | **GOVERNANCE_REFRESH=V1.2** |
| Feature PR | [#2755](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2755) → `main` @ `35a2999af` |
| Verified feature HEAD | `cacc70be1e88504d676ce6dd72f228d57a4f2405` |

## Delivered

- Prisma expand migration `20261216120000_master_dashboard_historical_p7_pr1_expand` → `platform_dashboard_historical_fact` (UTC `observed_at_utc`, default reporting TZ **Europe/Berlin**).
- Contract `historical/historical-fact-record.v1.schema.json` + fixture; validation + fail-closed writer guard (`MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED`).
- Ephemeral migrate gate (P7-MIG-01): `npm run test:master-dashboard-p7-pr1-migrate` on MD certification `nest-boot-check` job (ephemeral PostgreSQL).
- Rollback runbook: `docs/ops/master-dashboard-historical-rollback.md`.

## Explicit non-goals

- Aggregation workers, retention, backfill, trend APIs (P7-PR2…P7-PR5).
- Historical series read APIs / UI.
- Production deploy.

Independent review: [`P7_PR1_INDEPENDENT_REVIEW_2026-12-16.md`](P7_PR1_INDEPENDENT_REVIEW_2026-12-16.md) **PASS**. Merge attestation + closeout (MAD-50/MAD-51) per P7 DAG; MCE fragments-only.