# P7-PR2 — Daily/monthly historical aggregation jobs

| Field | Value |
|-------|-------|
| Inventory | P7-PR2 |
| Acceptance | **P7-AGG-01**, **P7-MISS-01** |
| Predecessor | P7-PR1 on `main` @ `5b6886134` |
| Governance | **GOVERNANCE_REFRESH=V1.2** · MCE fragments-only |

## Delivered

- Prisma expand: `platform_dashboard_historical_aggregate`, `platform_dashboard_historical_agg_checkpoint`, `PlatformDashboardHistoricalBucketGrain`.
- Pure reducer + reporting-TZ bucketing (`@shared/time/iana-timezone.util`).
- Idempotent upsert aggregation repository + processor (leader-scheduled daily/monthly crons).
- Scheduler registration `master_dashboard_historical_agg`; jobs gated by `MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED` and `MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED`.
- Contract `historical/historical-aggregate-value.v1.schema.json` + fixture.

## Explicit non-goals

- Retention/erasure (P7-PR3), backfill (P7-PR4), trend APIs (P7-PR5), scheduler leadership certification (P7-PR6 / **P7-SCHED-01**).
- Production deploy.

Independent review + attest + closeout per P7 DAG after CI green.