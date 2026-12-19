/** Client mirror of v2 `technical` section (connectivity reader payload). */

export type MasterDashboardV2TechnicalSectionAvailability =
  | 'READY'
  | 'BLOCKED_EXTERNAL'
  | 'UNAVAILABLE'
  | 'NOT_IMPLEMENTED';

export type MasterDashboardV2OperationalHealthState =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'CRITICAL'
  | 'UNKNOWN'
  | 'NOT_CONFIGURED'
  | 'NOT_APPLICABLE';

export type MasterDashboardV2OperationalFreshnessState = 'FRESH' | 'STALE' | 'UNAVAILABLE';

export type MasterDashboardV2TechnicalSignalKey =
  | 'api_readiness'
  | 'postgres'
  | 'redis'
  | 'queue_counts'
  | 'dimo_developer_token'
  | 'dimo_polling'
  | 'dimo_r9_webhook'
  | 'high_mobility';

export interface MasterDashboardV2TechnicalSignalSnapshot {
  rowId: number;
  signalKey: MasterDashboardV2TechnicalSignalKey;
  required: boolean;
  configured: boolean;
  sourceObservedAt: string | null;
  freshness: MasterDashboardV2OperationalFreshnessState;
  state: MasterDashboardV2OperationalHealthState;
  details?: Record<string, unknown>;
}

export interface MasterDashboardV2TechnicalSectionPayload {
  contractVersion: '1.0.0';
  signals: MasterDashboardV2TechnicalSignalSnapshot[];
}