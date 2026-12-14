import type {
  MasterDashboardActionCenterChannelCountsV1,
  MasterDashboardActionCenterChannelV1,
  MasterDashboardActionCenterItemV1,
  MasterDashboardActionCenterTechnicalPeakV1,
} from './master-dashboard-action-center-section.types';

const CHANNELS: MasterDashboardActionCenterChannelV1[] = ['TECHNICAL', 'COMMERCIAL', 'ORGANIZATION'];

export function emptyActionCenterChannelRollup(): Record<
  MasterDashboardActionCenterChannelV1,
  MasterDashboardActionCenterChannelCountsV1
> {
  return {
    TECHNICAL: { criticalCount: 0, warningCount: 0 },
    COMMERCIAL: { criticalCount: 0, warningCount: 0 },
    ORGANIZATION: { criticalCount: 0, warningCount: 0 },
  };
}

export function buildActionCenterChannelRollup(
  items: MasterDashboardActionCenterItemV1[],
): Record<MasterDashboardActionCenterChannelV1, MasterDashboardActionCenterChannelCountsV1> {
  const rollup = emptyActionCenterChannelRollup();
  for (const item of items) {
    const bucket = rollup[item.channel];
    if (item.severity === 'critical') bucket.criticalCount += 1;
    else if (item.severity === 'warning') bucket.warningCount += 1;
  }
  return rollup;
}

/** P6-SEP-01 — commercial items must not elevate technical attention peak. */
export function technicalAttentionPeakFromItems(
  items: MasterDashboardActionCenterItemV1[],
): MasterDashboardActionCenterTechnicalPeakV1 {
  let peak: MasterDashboardActionCenterTechnicalPeakV1 = 'none';
  for (const item of items) {
    if (item.channel !== 'TECHNICAL') continue;
    if (item.severity === 'critical') return 'critical';
    if (item.severity === 'warning') peak = 'warning';
  }
  return peak;
}

export function actionCenterChannels(): readonly MasterDashboardActionCenterChannelV1[] {
  return CHANNELS;
}