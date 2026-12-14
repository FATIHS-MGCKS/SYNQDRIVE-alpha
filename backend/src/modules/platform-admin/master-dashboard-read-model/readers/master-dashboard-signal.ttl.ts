/** Owner-approved TTL defaults (OD-MD-SIGNAL-TTL-BUNDLE) for P3-PR2 rows 1–3, 6. */
export const MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS = {
  apiReadiness: 120_000,
  postgres: 120_000,
  redis: 120_000,
  queueCounts: 60_000,
} as const;

/** P6-PR4 rows 11–13 (operational signal contract §2). */
export const MASTER_DASHBOARD_P6_PR4_SIGNAL_TTL_MS = {
  dimoPolling: 1_200_000,
  dimoR9WebhookFresh: 45_000,
  dimoR9WebhookStale: 300_000,
  highMobilityIngestion: 3_600_000,
} as const;