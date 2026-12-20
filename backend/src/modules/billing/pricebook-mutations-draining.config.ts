/** Operator-controlled cutover barrier (CUTOVER-503 / G01). Default OFF. */
export function isPricebookMutationsDrainingEnabled(): boolean {
  return process.env.BILLING_PRICEBOOK_MUTATIONS_DRAINING === 'true';
}

export function getPricebookMutationsDrainingRetryAfterSeconds(): number {
  const raw = process.env.BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS;
  const parsed = raw != null && raw !== '' ? Number.parseInt(raw, 10) : 300;
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 300;
  }
  return Math.min(3600, Math.floor(parsed));
}