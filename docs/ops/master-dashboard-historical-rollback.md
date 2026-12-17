# Master Dashboard historical intelligence — rollback (P7-PR1+)

Normative: [`architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_MIGRATION_SAFETY.md`](../../architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_MIGRATION_SAFETY.md) (OD-MD-P7-ROLLBACK-STRATEGY: **flag-off** default).

## P7-PR1 expand only (no writers enabled)

1. **Disable contract writers:** unset `MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED` (default off). Redeploy; no historical fact persistence APIs run.
2. **Disable aggregation:** set `MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED=1`.
3. **Disable retention (P7-PR3+):** set `MASTER_DASHBOARD_HISTORICAL_RETENTION_DISABLED=1`.
3. **Git revert** the P7-PR1 merge if schema/code must be removed from the application binary.

## Data on `platform_dashboard_historical_fact`

| State | Action |
|-------|--------|
| Table empty | Revert migration in a forward fix PR or leave dormant (preferred until P7-PR2). |
| Table contains rows | **Do not** rely on git revert alone — truncate table during maintenance window **or** keep table and stop writers (flag-off). |

Manual truncate (maintenance window, Owner-authorized):

```sql
TRUNCATE TABLE platform_dashboard_historical_fact;
```

## Production

No automatic data repair. Forward recovery = `MASTER_DASHBOARD_HISTORICAL_BACKFILL_ENABLED=1` + clear `MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED` (bounded 31d / 500k rows per run).