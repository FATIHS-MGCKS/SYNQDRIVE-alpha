import { hasMasterNavPermission } from '../navigation/master-nav-permissions';
import { isBillingOnlyMasterUser } from '../navigation/master-nav-permissions';
import { MASTER_DASHBOARD_V2_HUBS } from './master-dashboard-v2-ia.config';
import type { MasterDashboardV2HubConfig, MasterDashboardV2HubId } from './master-dashboard-v2-ia.types';
import type { MasterDashboardV2HubId } from './master-dashboard-v2-ia.types';

export function canAccessMasterDashboardV2Hub(hub: MasterDashboardV2HubConfig): boolean {
  return hub.permissions.some((p) => hasMasterNavPermission(p));
}

export function getVisibleMasterDashboardV2HubIds(): MasterDashboardV2HubId[] {
  if (isBillingOnlyMasterUser()) {
    return ['overview', 'business'];
  }
  return MASTER_DASHBOARD_V2_HUBS.filter(canAccessMasterDashboardV2Hub).map((h) => h.id);
}

export function normalizeMasterDashboardV2HubForViewer(
  requested: MasterDashboardV2HubId | null | undefined,
  visible: MasterDashboardV2HubId[],
): MasterDashboardV2HubId {
  const fallback = visible[0] ?? 'overview';
  if (!requested) return fallback;
  return visible.includes(requested) ? requested : fallback;
}