# P7-PR1 — Historical schema expand + contracts

| Field | Value |
|-------|-------|
| Inventory | P7-PR1 |
| Acceptance | **P7-HIS-01**, **P7-MIG-01**, **P7-MIG-02** |
| Predecessor | P6-PR3+ (P6 phase exit **GATE_PHASE_P6_EXIT** on `main`) |
| Governance | **GOVERNANCE_REFRESH=V1.2** |

## Delivered

- Prisma expand migration `20261216120000_master_dashboard_historical_p7_pr1_expand` → `platform_dashboard_historical_fact` (UTC `observed_at_utc`, default reporting TZ **Europe/Berlin**).
- Contract `historical/historical-fact-record.v1.schema.json` + fixture; validation + fail-closed writer guard (`MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED`).
- Ephemeral migrate gate (P7-MIG-01): `npm run test:master-dashboard-p7-pr1-migrate` on MD certification `nest-boot-check` job (ephemeral PostgreSQL).
- Rollback runbook: `docs/ops/master-dashboard-historical-rollback.md`.

## Explicit non-goals

- Aggregation workers, retention, backfill, trend APIs (P7-PR2…P7-PR5).
- Historical series read APIs / UI.
- Production deploy.

Independent review + attest + closeout per P6/P7 DAG after CI green.