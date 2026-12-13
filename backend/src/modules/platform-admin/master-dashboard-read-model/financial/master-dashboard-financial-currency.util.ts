const ISO_CURRENCY = /^[A-Z]{3}$/;

export function isMasterDashboardSupportedDisplayCurrency(currency: string | undefined | null): boolean {
  if (!currency || typeof currency !== 'string') {
    return false;
  }
  const trimmed = currency.trim().toUpperCase();
  return ISO_CURRENCY.test(trimmed);
}

export function normalizeMasterDashboardStripeEnvironment(
  raw: string | undefined | null,
): 'LIVE' | 'TEST' | 'UNKNOWN' {
  const n = (raw ?? '').trim().toUpperCase();
  if (n === 'LIVE') return 'LIVE';
  if (n === 'TEST') return 'TEST';
  return 'UNKNOWN';
}

export type MasterDashboardFinancialCommercialScope = 'COMMERCIAL' | 'INTERNAL' | 'TEST' | 'UNKNOWN';

/** P5-KPI-06 / P5-FIN-06 — OD7 commercial vs sandbox classification (metadata on money KPIs). */
export function normalizeMasterDashboardCommercialScope(
  raw: string | undefined | null,
): MasterDashboardFinancialCommercialScope {
  const n = (raw ?? '').trim().toUpperCase();
  if (n === 'COMMERCIAL') return 'COMMERCIAL';
  if (n === 'INTERNAL') return 'INTERNAL';
  if (n === 'TEST' || n === 'SANDBOX' || n === 'TEST_ORG') return 'TEST';
  if (n === 'UNKNOWN' || n === '') return 'UNKNOWN';
  return 'UNKNOWN';
}