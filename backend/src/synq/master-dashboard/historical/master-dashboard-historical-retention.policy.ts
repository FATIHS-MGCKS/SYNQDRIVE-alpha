/**
 * OD-MD-P7-RETENTION (Owner-approved): hot retention windows for dashboard historical tables.
 * Financial facts remain Billing authority — not duplicated here.
 */

/** Non-PII operational aggregates and facts — 24 calendar months. */
export const MASTER_DASHBOARD_HISTORICAL_OPERATIONAL_RETENTION_MONTHS = 24 as const;

/** PII-bearing metric facts — 12 calendar months (purpose limitation). */
export const MASTER_DASHBOARD_HISTORICAL_PII_FACT_RETENTION_MONTHS = 12 as const;

/** Bounded delete batch per retention iteration (P7-RET-01). */
export const MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE = 10_000 as const;

/** Catalog of fact types treated as PII-bearing counts (extend via admission PRs only). */
export const MASTER_DASHBOARD_PII_HISTORICAL_FACT_TYPES: ReadonlySet<string> = new Set([
  'platform.identity.unique_user_count',
]);

export function isPiiBearingMasterDashboardHistoricalFactType(factType: string): boolean {
  if (MASTER_DASHBOARD_PII_HISTORICAL_FACT_TYPES.has(factType)) return true;
  return factType.includes('.pii.');
}

export function subtractCalendarMonths(reference: Date, months: number): Date {
  const d = new Date(reference.getTime());
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}

export function operationalRetentionCutoffUtc(reference: Date = new Date()): Date {
  return subtractCalendarMonths(reference, MASTER_DASHBOARD_HISTORICAL_OPERATIONAL_RETENTION_MONTHS);
}

export function piiFactRetentionCutoffUtc(reference: Date = new Date()): Date {
  return subtractCalendarMonths(reference, MASTER_DASHBOARD_HISTORICAL_PII_FACT_RETENTION_MONTHS);
}