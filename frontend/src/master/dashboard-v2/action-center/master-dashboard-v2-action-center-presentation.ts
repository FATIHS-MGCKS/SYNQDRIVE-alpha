import type { SupportedLocale } from '../../../i18n/locales';
import { formatDashboardInteger } from '../../dashboard/master-dashboard-format';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import { applyMasterDrilldownUrl } from '../../navigation/master-drilldown';
import type { MasterView } from '../../navigation/master-nav.types';
import type {
  MasterDashboardV2ActionCenterAttentionReasonCode,
  MasterDashboardV2ActionCenterItem,
  MasterDashboardV2ActionCenterSectionPayload,
  MasterDashboardV2ActionCenterSectionAvailability,
  MasterDashboardV2ActionCenterTechnicalPeak,
} from './master-dashboard-v2-action-center.types';

const SUMMARY_REASON_KEYS: Record<MasterDashboardV2ActionCenterAttentionReasonCode, string> = {
  PAST_DUE: 'master.dashboard.v2.actionCenter.reason.pastDue',
  RECONCILIATION_DRIFT: 'master.dashboard.v2.actionCenter.reason.reconciliationDrift',
};

const CHANNEL_LABEL_KEYS = {
  TECHNICAL: 'master.dashboard.v2.actionCenter.channel.technical',
  COMMERCIAL: 'master.dashboard.v2.actionCenter.channel.commercial',
  ORGANIZATION: 'master.dashboard.v2.actionCenter.channel.organization',
} as const;

const PEAK_LABEL_KEYS: Record<MasterDashboardV2ActionCenterTechnicalPeak, string> = {
  none: 'master.dashboard.v2.actionCenter.peak.none',
  warning: 'master.dashboard.v2.actionCenter.peak.warning',
  critical: 'master.dashboard.v2.actionCenter.peak.critical',
};

export function translateActionCenterSummary(summary: string, t: MasterDashboardTranslate): string {
  const key = SUMMARY_REASON_KEYS[summary as MasterDashboardV2ActionCenterAttentionReasonCode];
  if (key) {
    return t(key as Parameters<typeof t>[0]);
  }
  return summary;
}

export function translateActionCenterChannel(
  channel: MasterDashboardV2ActionCenterItem['channel'],
  t: MasterDashboardTranslate,
): string {
  return t(CHANNEL_LABEL_KEYS[channel] as Parameters<typeof t>[0]);
}

export function formatActionCenterCount(
  value: number,
  locale: SupportedLocale,
  t: MasterDashboardTranslate,
): string {
  return formatDashboardInteger(value, locale, t('master.dashboard.v2.actionCenter.metric.unavailable'));
}

export function actionCenterTechnicalPeakLabel(
  peak: MasterDashboardV2ActionCenterTechnicalPeak,
  t: MasterDashboardTranslate,
): string {
  return t(PEAK_LABEL_KEYS[peak] as Parameters<typeof t>[0]);
}

export function actionCenterSectionStatusMessage(
  availability: MasterDashboardV2ActionCenterSectionAvailability | undefined,
  t: MasterDashboardTranslate,
): string | null {
  switch (availability) {
    case 'BLOCKED_EXTERNAL':
      return t('master.dashboard.v2.actionCenter.status.blockedExternal');
    case 'UNAVAILABLE':
    case 'NOT_IMPLEMENTED':
      return t('master.dashboard.v2.actionCenter.status.unavailable');
    default:
      return null;
  }
}

export function navigateActionCenterDrilldown(
  item: MasterDashboardV2ActionCenterItem,
  onViewChange: (view: MasterView) => void,
): void {
  if (!item.drilldownView) return;
  const resolved = applyMasterDrilldownUrl(item.drilldownView, item.drilldownParams);
  onViewChange(resolved as MasterView);
}

export function actionCenterSummaryMetrics(payload: MasterDashboardV2ActionCenterSectionPayload) {
  return payload.summary;
}