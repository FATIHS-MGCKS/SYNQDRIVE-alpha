/** Executive overview section (P4-PR1 / KPI dictionary v1). */

export const MASTER_DASHBOARD_EXECUTIVE_SECTION_CONTRACT_VERSION = '1.0.0' as const;

export interface MasterDashboardActiveOrganizationsKpiV1 {
  value: number | null;
  unknownCount: boolean;
}

export interface MasterDashboardOrgAttentionItemV1 {
  organizationId: string;
  organizationName: string;
  reasons: string[];
  severity: 'critical' | 'warning';
}

export interface MasterDashboardOrgsNeedingAttentionKpiV1 {
  count: number;
  items: MasterDashboardOrgAttentionItemV1[];
  queryFailed: boolean;
}

export interface MasterDashboardExecutiveSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_EXECUTIVE_SECTION_CONTRACT_VERSION;
  kpis: {
    activeOrganizations: MasterDashboardActiveOrganizationsKpiV1;
    orgsNeedingAttention: MasterDashboardOrgsNeedingAttentionKpiV1;
  };
}