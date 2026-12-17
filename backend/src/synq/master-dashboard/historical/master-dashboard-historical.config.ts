/** Master Dashboard P7 historical intelligence — env gates (writers off by default). */

export const MASTER_DASHBOARD_HISTORICAL_FACT_CONTRACT_VERSION = '1.0.0' as const;

/** When not `1`, historical fact persistence contracts must remain read-only (P7-MIG-02). */
export const MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENV =
  'MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED' as const;

/** Kill switch for aggregation enqueue (P7-PR2+); default allows scheduler wiring tests only. */
export const MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED_ENV =
  'MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED' as const;

/** Kill switch for retention / erasure jobs (P7-PR3); default allows wiring tests only. */
export const MASTER_DASHBOARD_HISTORICAL_RETENTION_DISABLED_ENV =
  'MASTER_DASHBOARD_HISTORICAL_RETENTION_DISABLED' as const;

/** Explicit enable for bounded backfill (P7-PR4); default off per migration safety. */
export const MASTER_DASHBOARD_HISTORICAL_BACKFILL_ENABLED_ENV =
  'MASTER_DASHBOARD_HISTORICAL_BACKFILL_ENABLED' as const;

export const MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE = 'Europe/Berlin' as const;

export function isMasterDashboardHistoricalContractV1Enabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env[MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENV] === '1';
}

export function isMasterDashboardHistoricalAggregationDisabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const raw = env[MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED_ENV];
  return raw === '1' || raw === 'true';
}

export function isMasterDashboardHistoricalRetentionDisabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const raw = env[MASTER_DASHBOARD_HISTORICAL_RETENTION_DISABLED_ENV];
  return raw === '1' || raw === 'true';
}

export function shouldRunMasterDashboardHistoricalRetentionJobs(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    isMasterDashboardHistoricalContractV1Enabled(env) &&
    !isMasterDashboardHistoricalRetentionDisabled(env)
  );
}

export function isMasterDashboardHistoricalBackfillEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env[MASTER_DASHBOARD_HISTORICAL_BACKFILL_ENABLED_ENV] === '1';
}

export function shouldRunMasterDashboardHistoricalBackfillJobs(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    isMasterDashboardHistoricalContractV1Enabled(env) &&
    isMasterDashboardHistoricalBackfillEnabled(env) &&
    !isMasterDashboardHistoricalAggregationDisabled(env)
  );
}