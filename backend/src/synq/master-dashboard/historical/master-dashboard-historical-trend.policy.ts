/** Master Dashboard P7-PR5 trend read bounds (aligned with operational retention window). */

import { MASTER_DASHBOARD_HISTORICAL_OPERATIONAL_RETENTION_MONTHS } from './master-dashboard-historical-retention.policy';

/** Maximum points returned per trend response (API cap). */
export const MASTER_DASHBOARD_HISTORICAL_TREND_MAX_POINTS = 400 as const;

export const MASTER_DASHBOARD_HISTORICAL_SERIES_CONTRACT_VERSION = '1.0.0' as const;

export function masterDashboardHistoricalTrendMaxLookbackMs(reference: Date = new Date()): number {
  return (
    MASTER_DASHBOARD_HISTORICAL_OPERATIONAL_RETENTION_MONTHS * 31 * 24 * 60 * 60 * 1000
  );
}

export function clampTrendWindow(params: {
  from: Date;
  to: Date;
  reference?: Date;
}): { from: Date; to: Date } {
  const reference = params.reference ?? new Date();
  const earliest = new Date(reference.getTime() - masterDashboardHistoricalTrendMaxLookbackMs(reference));
  let from = params.from;
  let to = params.to;
  if (from.getTime() < earliest.getTime()) from = earliest;
  if (to.getTime() < from.getTime()) to = from;
  return { from, to };
}