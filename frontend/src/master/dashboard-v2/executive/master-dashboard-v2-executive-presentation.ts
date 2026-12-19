import type { SupportedLocale } from '../../../i18n/locales';
import { formatDashboardInteger } from '../../dashboard/master-dashboard-format';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import type {
  MasterDashboardV2ExecutiveActiveOrganizationsKpi,
  MasterDashboardV2ExecutiveAttentionReasonCode,
  MasterDashboardV2ExecutiveOrgsNeedingAttentionKpi,
  MasterDashboardV2SectionAvailability,
} from './master-dashboard-v2-executive.types';

const ATTENTION_REASON_KEYS: Record<
  MasterDashboardV2ExecutiveAttentionReasonCode,
  string
> = {
  PAST_DUE: 'master.dashboard.v2.executive.attention.reason.pastDue',
  RECONCILIATION_DRIFT: 'master.dashboard.v2.executive.attention.reason.reconciliationDrift',
};

export function translateExecutiveAttentionReason(
  reason: string,
  t: MasterDashboardTranslate,
): string {
  const key = ATTENTION_REASON_KEYS[reason as MasterDashboardV2ExecutiveAttentionReasonCode];
  if (key) {
    return t(key as Parameters<typeof t>[0]);
  }
  return reason;
}

export function formatExecutiveActiveOrganizationsValue(
  kpi: MasterDashboardV2ExecutiveActiveOrganizationsKpi,
  locale: SupportedLocale,
  t: MasterDashboardTranslate,
): string {
  if (kpi.unknownCount || kpi.value == null) {
    return t('master.dashboard.v2.executive.metric.unavailable');
  }
  return formatDashboardInteger(kpi.value, locale, t('master.dashboard.v2.executive.metric.unavailable'));
}

export function formatExecutiveAttentionCount(
  kpi: MasterDashboardV2ExecutiveOrgsNeedingAttentionKpi,
  locale: SupportedLocale,
  t: MasterDashboardTranslate,
): string {
  if (kpi.queryFailed) {
    return t('master.dashboard.v2.executive.metric.unavailable');
  }
  return formatDashboardInteger(kpi.count, locale, t('master.dashboard.v2.executive.metric.unavailable'));
}

export function executiveSectionStatusMessage(
  availability: MasterDashboardV2SectionAvailability | undefined,
  t: MasterDashboardTranslate,
): string | null {
  switch (availability) {
    case 'BLOCKED_EXTERNAL':
      return t('master.dashboard.v2.executive.status.blockedExternal');
    case 'UNAVAILABLE':
    case 'NOT_IMPLEMENTED':
      return t('master.dashboard.v2.executive.status.unavailable');
    default:
      return null;
  }
}