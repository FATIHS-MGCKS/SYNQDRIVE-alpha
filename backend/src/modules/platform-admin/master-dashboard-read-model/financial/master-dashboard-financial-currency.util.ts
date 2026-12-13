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