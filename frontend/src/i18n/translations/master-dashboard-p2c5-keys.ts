/**
 * P2C.5 refresh UX keys (nine-locale parity).
 */
export const masterDashboardP2c5KeysEn = {
  'master.dashboard.refresh.inProgress': 'Refreshing…',
  'master.dashboard.refresh.backgroundIndicator': 'Updating in background',
} as const;

export const MASTER_DASHBOARD_P2C5_KEY_LIST = Object.keys(masterDashboardP2c5KeysEn) as Array<
  keyof typeof masterDashboardP2c5KeysEn
>;