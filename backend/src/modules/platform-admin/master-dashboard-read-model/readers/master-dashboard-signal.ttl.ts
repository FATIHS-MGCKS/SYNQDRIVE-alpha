/** Owner-approved TTL defaults (OD-MD-SIGNAL-TTL-BUNDLE) for P3-PR2 rows 1–3, 6. */
export const MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS = {
  apiReadiness: 120_000,
  postgres: 120_000,
  redis: 120_000,
  queueCounts: 60_000,
} as const;