import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from './p2b3-deadline-budget.config';

/** OD-MD-P3-POLL-BUDGET / OD-P2C-04 — client operational poll interval unchanged at P3-PR6. */
export const MASTER_DASHBOARD_OPERATIONAL_CLIENT_REFRESH_MS =
  MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.OPERATIONAL_REFRESH_MS;

export const MASTER_DASHBOARD_P3_POLL_ACCEPTANCE_ID = 'P3-POLL-01';

/** Owner-approved non-goals — no provider ingestion cadence changes in P3-PR6. */
export const MASTER_DASHBOARD_P3_POLL_PROVIDER_NON_GOALS = [
  'dimo_polling',
  'high_mobility_polling',
  'vehicle_telemetry_polling',
  'trip_detection',
  'provider_ingestion_cadence',
] as const;

export type MasterDashboardBackgroundPollSkipReason =
  | 'cache_fresh_within_refresh_budget'
  | 'document_hidden';

export function shouldSkipMasterDashboardBackgroundPoll(input: {
  intent: 'initial' | 'manual' | 'background';
  cachedAtMs: number | null;
  evaluationNowMs: number;
  refreshMs?: number;
  documentHidden?: boolean;
}): { skip: true; reason: MasterDashboardBackgroundPollSkipReason } | { skip: false } {
  if (input.intent !== 'background') {
    return { skip: false };
  }
  if (input.documentHidden) {
    return { skip: true, reason: 'document_hidden' };
  }
  const refreshMs = input.refreshMs ?? MASTER_DASHBOARD_OPERATIONAL_CLIENT_REFRESH_MS;
  if (
    input.cachedAtMs != null &&
    input.evaluationNowMs - input.cachedAtMs < refreshMs
  ) {
    return { skip: true, reason: 'cache_fresh_within_refresh_budget' };
  }
  return { skip: false };
}