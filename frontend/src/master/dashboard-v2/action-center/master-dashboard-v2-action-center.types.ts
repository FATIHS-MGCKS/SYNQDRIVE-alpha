/** Client mirror of P6 action_center section (read-model v2 envelope slot). */

import type { MasterDashboardV2SectionAvailability } from '../executive/master-dashboard-v2-executive.types';

export const MASTER_DASHBOARD_V2_ACTION_CENTER_CONTRACT_VERSION = '1.1.0' as const;

export type MasterDashboardV2ActionCenterChannel = 'TECHNICAL' | 'COMMERCIAL' | 'ORGANIZATION';

export type MasterDashboardV2ActionCenterSeverity = 'critical' | 'warning' | 'info';

export type MasterDashboardV2ActionCenterTechnicalPeak = 'none' | 'warning' | 'critical';

export interface MasterDashboardV2ActionCenterChannelCounts {
  criticalCount: number;
  warningCount: number;
}

export interface MasterDashboardV2ActionCenterItem {
  sourceId: string;
  channel: MasterDashboardV2ActionCenterChannel;
  severity: MasterDashboardV2ActionCenterSeverity;
  summary: string;
  affectedComponent?: string;
  organizationId?: string;
  organizationName?: string;
  drilldownView?: string;
  drilldownParams?: Record<string, string>;
  evaluatedAt: string;
  onsetAuthoritative: boolean;
}

export interface MasterDashboardV2ActionCenterSectionPayload {
  contractVersion: typeof MASTER_DASHBOARD_V2_ACTION_CENTER_CONTRACT_VERSION;
  asOf: string;
  summary: {
    totalCount: number;
    criticalCount: number;
    warningCount: number;
    channelRollup: Record<MasterDashboardV2ActionCenterChannel, MasterDashboardV2ActionCenterChannelCounts>;
    technicalAttentionPeak: MasterDashboardV2ActionCenterTechnicalPeak;
  };
  items: MasterDashboardV2ActionCenterItem[];
  truncated: boolean;
  listComplete: boolean;
}

export type MasterDashboardV2ActionCenterAttentionReasonCode = 'PAST_DUE' | 'RECONCILIATION_DRIFT';

export type MasterDashboardV2ActionCenterSectionAvailability = MasterDashboardV2SectionAvailability;