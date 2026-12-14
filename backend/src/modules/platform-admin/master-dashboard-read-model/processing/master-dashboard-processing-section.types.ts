export const MASTER_DASHBOARD_PROCESSING_SECTION_CONTRACT_VERSION = '1.0.0' as const;

export type MasterDashboardProcessingMonitoringAvailabilityV1 =
  | 'observed'
  | 'partial'
  | 'unavailable'
  | 'workers_not_enabled';

export type MasterDashboardProcessingQueueStatusV1 =
  | 'healthy'
  | 'warning'
  | 'critical'
  | 'idle'
  | 'unavailable';

export type MasterDashboardProcessingQueueObservationV1 = 'observed' | 'unavailable';

export type MasterDashboardProcessingWorkerAvailabilityV1 = 'observed' | 'workers_not_enabled';

export type MasterDashboardProcessingWorkerStateV1 =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'CRITICAL'
  | 'UNKNOWN'
  | 'NOT_APPLICABLE';

export type MasterDashboardProcessingAggregateQueueAttentionV1 =
  | 'none'
  | 'warning'
  | 'critical'
  | 'unknown';

export interface MasterDashboardProcessingThresholdPolicyV1 {
  delayedCriticalAbove: number;
  delayedWarningAbove: number;
  waitingWarningAbove: number;
}

export interface MasterDashboardProcessingQueueRowV1 {
  queue: string;
  waiting: number | null;
  active: number | null;
  delayed: number | null;
  failed: number | null;
  completed: number | null;
  paused: number | null;
  status: MasterDashboardProcessingQueueStatusV1;
  observation: MasterDashboardProcessingQueueObservationV1;
}

export interface MasterDashboardProcessingSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_PROCESSING_SECTION_CONTRACT_VERSION;
  asOf: string;
  monitoring: {
    availability: MasterDashboardProcessingMonitoringAvailabilityV1;
    observedAt: string;
    scope: 'replica' | 'platform';
    reason?: string;
  };
  thresholdPolicy: MasterDashboardProcessingThresholdPolicyV1;
  queues: MasterDashboardProcessingQueueRowV1[];
  workerRuntime: {
    workersEnabled: boolean;
    availability: MasterDashboardProcessingWorkerAvailabilityV1;
    state: MasterDashboardProcessingWorkerStateV1;
    evaluatedAt: string;
  };
  summary: {
    observedQueueCount: number;
    criticalQueueCount: number;
    warningQueueCount: number;
    unavailableQueueCount: number;
    aggregateQueueAttention: MasterDashboardProcessingAggregateQueueAttentionV1;
  };
}