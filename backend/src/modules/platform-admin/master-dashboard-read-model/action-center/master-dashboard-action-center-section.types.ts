export const MASTER_DASHBOARD_ACTION_CENTER_SECTION_CONTRACT_VERSION = '1.1.0' as const;

export const MASTER_DASHBOARD_ACTION_CENTER_MAX_ITEMS = 50 as const;

export type MasterDashboardActionCenterChannelV1 = 'TECHNICAL' | 'COMMERCIAL' | 'ORGANIZATION';

export type MasterDashboardActionCenterSeverityV1 = 'critical' | 'warning' | 'info';

export interface MasterDashboardActionCenterItemV1 {
  sourceId: string;
  channel: MasterDashboardActionCenterChannelV1;
  severity: MasterDashboardActionCenterSeverityV1;
  summary: string;
  affectedComponent?: string;
  organizationId?: string;
  organizationName?: string;
  drilldownView?: string;
  drilldownParams?: Record<string, string>;
  evaluatedAt: string;
  onsetAuthoritative: boolean;
}

export type MasterDashboardActionCenterChannelCountsV1 = {
  criticalCount: number;
  warningCount: number;
};

export type MasterDashboardActionCenterTechnicalPeakV1 = 'none' | 'warning' | 'critical';

export interface MasterDashboardActionCenterSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_ACTION_CENTER_SECTION_CONTRACT_VERSION;
  asOf: string;
  summary: {
    totalCount: number;
    criticalCount: number;
    warningCount: number;
    channelRollup: Record<MasterDashboardActionCenterChannelV1, MasterDashboardActionCenterChannelCountsV1>;
    technicalAttentionPeak: MasterDashboardActionCenterTechnicalPeakV1;
  };
  items: MasterDashboardActionCenterItemV1[];
  truncated: boolean;
  listComplete: boolean;
}