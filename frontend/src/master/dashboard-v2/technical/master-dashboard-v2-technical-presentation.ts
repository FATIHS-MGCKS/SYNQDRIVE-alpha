import type { StatusTone } from '../../../components/patterns';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import { formatObservationTimeForLocale } from '../../dashboard/dashboard.utils';
import type { SupportedLocale } from '../../../i18n/locales';
import type {
  MasterDashboardV2OperationalFreshnessState,
  MasterDashboardV2OperationalHealthState,
  MasterDashboardV2TechnicalSectionAvailability,
  MasterDashboardV2TechnicalSignalKey,
} from './master-dashboard-v2-technical.types';

export function technicalHubStatusMessage(
  availability: MasterDashboardV2TechnicalSectionAvailability | undefined,
  t: MasterDashboardTranslate,
): string | null {
  switch (availability) {
    case 'BLOCKED_EXTERNAL':
      return t('master.dashboard.v2.technical.status.blockedExternal');
    case 'UNAVAILABLE':
    case 'NOT_IMPLEMENTED':
      return t('master.dashboard.v2.technical.status.unavailable');
    default:
      return null;
  }
}

export function technicalSignalLabelKey(signalKey: MasterDashboardV2TechnicalSignalKey): string {
  return `master.dashboard.v2.technical.signal.${signalKey}`;
}

export function technicalHealthStateLabel(
  state: MasterDashboardV2OperationalHealthState,
  t: MasterDashboardTranslate,
): string {
  const key = `master.dashboard.v2.technical.state.${state}`;
  const translated = t(key);
  return translated !== key ? translated : t('master.dashboard.status.unsupported');
}

export function technicalFreshnessLabel(
  freshness: MasterDashboardV2OperationalFreshnessState,
  t: MasterDashboardTranslate,
): string {
  const key = `master.dashboard.v2.technical.freshness.${freshness}`;
  const translated = t(key);
  return translated !== key ? translated : t('master.dashboard.status.unsupported');
}

export function technicalHealthStateTone(state: MasterDashboardV2OperationalHealthState): StatusTone {
  if (state === 'CRITICAL') return 'critical';
  if (state === 'DEGRADED') return 'warning';
  if (state === 'HEALTHY') return 'success';
  return 'neutral';
}

export function formatTechnicalObservedAt(
  iso: string | null,
  locale: SupportedLocale,
  t: MasterDashboardTranslate,
): string {
  if (!iso) return t('master.dashboard.v2.technical.observedAt.unavailable');
  return (
    formatObservationTimeForLocale(iso, locale, t('master.dashboard.v2.technical.observedAt.unavailable')) ||
    t('master.dashboard.v2.technical.observedAt.unavailable')
  );
}