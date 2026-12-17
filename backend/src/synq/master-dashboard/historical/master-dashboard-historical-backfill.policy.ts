/** Owner decision OD-MD-P7-BACKFILL — bounded historical aggregation backfill. */

/** Maximum reporting-calendar days processed in a single backfill run. */
export const MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_DAYS_PER_RUN = 31 as const;

/** Maximum historical fact rows scanned per backfill run (abort before exceeding). */
export const MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_FACT_ROWS_PER_RUN = 500_000 as const;

export const MASTER_DASHBOARD_HISTORICAL_BACKFILL_JOB_KEY =
  'master_dashboard_historical_backfill_daily_v1' as const;

export type MasterDashboardHistoricalBackfillRunOutcome =
  | 'DISABLED'
  | 'CAUGHT_UP'
  | 'COMPLETED'
  | 'DAY_WINDOW_CAP'
  | 'ROW_CAP_ABORT';

export type MasterDashboardHistoricalBackfillRunReport = {
  outcome: MasterDashboardHistoricalBackfillRunOutcome;
  bucketsProcessed: number;
  factRowsProcessed: number;
  lastBucketStartUtc: Date | null;
};