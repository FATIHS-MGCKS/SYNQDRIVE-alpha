import type {
  MasterDashboardIdentityMetricsV1,
  MasterDashboardMembershipsVsInvitesV1,
} from './master-dashboard-identity-metrics.util';
import type { MasterDashboardOrgCountKpiV1 } from '../organizations/master-dashboard-organizations-section.types';

export const MASTER_DASHBOARD_IDENTITIES_SECTION_CONTRACT_VERSION = '1.0.0' as const;

export interface MasterDashboardIdentitiesSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_IDENTITIES_SECTION_CONTRACT_VERSION;
  /** P4-ID-01 — distinct platform user registry count */
  uniquePlatformUsers: MasterDashboardOrgCountKpiV1;
  /** P4-ID-02 — memberships vs pending invites */
  membershipsVsInvites: MasterDashboardMembershipsVsInvitesV1;
}

export type { MasterDashboardIdentityMetricsV1, MasterDashboardMembershipsVsInvitesV1 };