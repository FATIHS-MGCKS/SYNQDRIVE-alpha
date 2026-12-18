import {
  MASTER_DASHBOARD_V2_DEFAULT_HUB,
  MASTER_DASHBOARD_V2_HUB_IDS,
  type MasterDashboardV2HubConfig,
  type MasterDashboardV2HubId,
} from './master-dashboard-v2-ia.types';

/** OD-MD-P8-IA: Overview (default) · Business · Technical */
export const MASTER_DASHBOARD_V2_HUBS: MasterDashboardV2HubConfig[] = [
  {
    id: 'overview',
    labelKey: 'master.dashboard.v2.hub.overview',
    permissions: ['MASTER_ADMIN', 'master-billing'],
  },
  {
    id: 'business',
    labelKey: 'master.dashboard.v2.hub.business',
    permissions: ['MASTER_ADMIN', 'master-billing'],
  },
  {
    id: 'technical',
    labelKey: 'master.dashboard.v2.hub.technical',
    permissions: ['MASTER_ADMIN'],
  },
];

export const MASTER_DASHBOARD_V2_HUB_BY_ID: Record<
  MasterDashboardV2HubId,
  MasterDashboardV2HubConfig
> = Object.fromEntries(MASTER_DASHBOARD_V2_HUBS.map((h) => [h.id, h])) as Record<
  MasterDashboardV2HubId,
  MasterDashboardV2HubConfig
>;

export function isMasterDashboardV2HubId(value: string | null | undefined): value is MasterDashboardV2HubId {
  return value != null && (MASTER_DASHBOARD_V2_HUB_IDS as readonly string[]).includes(value);
}

export function masterDashboardV2DefaultHub(): MasterDashboardV2HubId {
  return MASTER_DASHBOARD_V2_DEFAULT_HUB;
}