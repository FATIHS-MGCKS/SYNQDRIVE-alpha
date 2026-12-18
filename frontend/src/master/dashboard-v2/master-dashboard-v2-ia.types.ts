import type { MasterNavPermission } from '../navigation/master-nav.types';

export const MASTER_DASHBOARD_V2_HUB_IDS = ['overview', 'business', 'technical'] as const;

export type MasterDashboardV2HubId = (typeof MASTER_DASHBOARD_V2_HUB_IDS)[number];

export const MASTER_DASHBOARD_V2_DEFAULT_HUB: MasterDashboardV2HubId = 'overview';

export const MASTER_DASHBOARD_V2_HUB_QUERY_PARAM = 'mdHub';

export interface MasterDashboardV2HubConfig {
  id: MasterDashboardV2HubId;
  labelKey: string;
  permissions: MasterNavPermission[];
}