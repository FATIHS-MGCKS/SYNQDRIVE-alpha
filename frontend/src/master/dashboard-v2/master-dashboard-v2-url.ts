import {
  isMasterDashboardV2HubId,
  masterDashboardV2DefaultHub,
} from './master-dashboard-v2-ia.config';
import {
  getVisibleMasterDashboardV2HubIds,
  normalizeMasterDashboardV2HubForViewer,
} from './master-dashboard-v2-ia-permissions';
import {
  MASTER_DASHBOARD_V2_HUB_QUERY_PARAM,
  type MasterDashboardV2HubId,
} from './master-dashboard-v2-ia.types';

export function readMasterDashboardV2Hub(search: string): MasterDashboardV2HubId | null {
  const raw = new URLSearchParams(search).get(MASTER_DASHBOARD_V2_HUB_QUERY_PARAM);
  return isMasterDashboardV2HubId(raw) ? raw : null;
}

export function resolveMasterDashboardV2Hub(search: string): MasterDashboardV2HubId {
  const visible = getVisibleMasterDashboardV2HubIds();
  const requested = readMasterDashboardV2Hub(search);
  return normalizeMasterDashboardV2HubForViewer(requested ?? masterDashboardV2DefaultHub(), visible);
}

export function syncMasterDashboardV2HubUrl(
  hub: MasterDashboardV2HubId,
  opts?: { replace?: boolean },
) {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view') ?? params.get('masterView');
  if (view && view !== 'dashboard') return;

  if (hub === masterDashboardV2DefaultHub()) {
    params.delete(MASTER_DASHBOARD_V2_HUB_QUERY_PARAM);
  } else {
    params.set(MASTER_DASHBOARD_V2_HUB_QUERY_PARAM, hub);
  }
  const qs = params.toString();
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
  if (opts?.replace) {
    window.history.replaceState({ mdHub: hub }, '', next);
  } else {
    window.history.pushState({ mdHub: hub }, '', next);
  }
}