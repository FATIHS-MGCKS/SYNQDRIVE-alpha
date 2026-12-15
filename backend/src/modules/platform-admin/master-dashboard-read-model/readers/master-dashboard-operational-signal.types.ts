import type { OperationalFreshnessState, OperationalHealthState } from '../../../../synq/platform-operational-status/operational-status-contract';

export type MasterDashboardOperationalSignalRowId =
  | 1
  | 2
  | 3
  | 6
  | 10
  | 11
  | 12
  | 13
  | 16
  | 17
  | 18
  | 19;

export interface MasterDashboardOperationalSignalSnapshot {
  rowId: MasterDashboardOperationalSignalRowId;
  signalKey:
    | 'api_readiness'
    | 'postgres'
    | 'redis'
    | 'queue_counts'
    | 'dimo_developer_token'
    | 'dimo_polling'
    | 'dimo_r9_webhook'
    | 'high_mobility'
    | 'notifications'
    | 'local_backup'
    | 'offsite_backup'
    | 'restore_validation';
  required: boolean;
  configured: boolean;
  sourceObservedAt: string | null;
  freshness: OperationalFreshnessState;
  state: OperationalHealthState;
  details?: Record<string, unknown>;
}

export interface MasterDashboardTechnicalSectionPayloadV1 {
  contractVersion: '1.0.0';
  signals: MasterDashboardOperationalSignalSnapshot[];
}