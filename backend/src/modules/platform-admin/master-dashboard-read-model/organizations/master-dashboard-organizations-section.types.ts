import type { MasterDashboardOrgAttentionItemV1 } from '../executive/master-dashboard-executive-section.types';

export const MASTER_DASHBOARD_ORGANIZATIONS_SECTION_CONTRACT_VERSION = '1.0.0' as const;

export interface MasterDashboardOrgCountKpiV1 {
  value: number | null;
  unknownCount: boolean;
}

export interface MasterDashboardOrganizationsSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_ORGANIZATIONS_SECTION_CONTRACT_VERSION;
  lifecycle: {
    total: MasterDashboardOrgCountKpiV1;
    active: MasterDashboardOrgCountKpiV1;
    pending: MasterDashboardOrgCountKpiV1;
    suspended: MasterDashboardOrgCountKpiV1;
    archived: MasterDashboardOrgCountKpiV1;
  };
  attention: {
    count: number;
    items: MasterDashboardOrgAttentionItemV1[];
    queryFailed: boolean;
  };
  platformUsers: MasterDashboardOrgCountKpiV1;
  membershipsAndInvites: {
    memberships: MasterDashboardOrgCountKpiV1;
    pendingInvites: MasterDashboardOrgCountKpiV1;
    notApplicable: boolean;
  };
}