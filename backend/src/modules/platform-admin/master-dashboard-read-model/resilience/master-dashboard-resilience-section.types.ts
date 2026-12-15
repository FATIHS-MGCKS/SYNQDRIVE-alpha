import type { ResilienceStatusDto } from '../../../../synq/platform-operational-status/dashboard-projection.types';
import type { MasterDashboardOperationalSignalSnapshot } from '../readers/master-dashboard-operational-signal.types';

export const MASTER_DASHBOARD_RESILIENCE_SECTION_CONTRACT_VERSION = '1.0.0' as const;

export interface MasterDashboardResilienceBackupThresholdPolicyV1 {
  /** Read-model code thresholds (26h / 72h) — alert rule may differ (PAD-CON-003). */
  codeOkMaxAgeHours: number;
  codeCriticalMinAgeHours: number;
  alertRuleStaleHours: number;
  alignmentDisposition: 'PAD-CON-003_OPEN';
}

export interface MasterDashboardResilienceSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_RESILIENCE_SECTION_CONTRACT_VERSION;
  asOf: string;
  presentation: Pick<
    ResilienceStatusDto,
    'generatedAt' | 'overall' | 'source' | 'postgres' | 'clickhouse' | 'offsite' | 'restoreValidation'
  >;
  backupThresholdPolicy: MasterDashboardResilienceBackupThresholdPolicyV1;
  signals: MasterDashboardOperationalSignalSnapshot[];
}