/**
 * Trusted workflow_dispatch input parsing (no shell interpolation).
 */

/** @param {string | undefined} raw */
export function parseLivePrNumber(raw) {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (!/^\d{1,6}$/.test(trimmed)) {
    throw new Error(`Invalid MOI_LIVE_PR_NUMBER: ${raw}`);
  }
  const n = Number.parseInt(trimmed, 10);
  if (n < 1 || n > 999_999) {
    throw new Error(`Invalid MOI_LIVE_PR_NUMBER: ${raw}`);
  }
  return n;
}

export function parseFixtureMode(raw) {
  return raw === '1' || raw === 'true';
}