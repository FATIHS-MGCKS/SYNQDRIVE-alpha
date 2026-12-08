import type { DashboardDomainStatusLevel, DashboardOverallStatus } from './types';
import type { StatusTone } from '../../components/patterns';
import type { SupportedLocale } from '../../i18n/locales';
import {
  formatDashboardElapsedDuration,
  formatDashboardObservationDateTime,
  formatDashboardRelativeSince,
} from './master-dashboard-format';

export function overallStatusTone(status: DashboardOverallStatus): StatusTone {
  if (status === 'critical') return 'critical';
  if (status === 'warning') return 'warning';
  if (status === 'healthy') return 'success';
  return 'neutral';
}

export function domainLevelTone(level: DashboardDomainStatusLevel): StatusTone {
  if (level === 'critical') return 'critical';
  if (level === 'warning') return 'warning';
  if (level === 'ok') return 'success';
  return 'neutral';
}

export function formatObservationTimeForLocale(
  iso: string,
  locale: SupportedLocale,
  unavailable = '',
): string {
  const out = formatDashboardObservationDateTime(iso, locale, unavailable);
  return out === unavailable ? '' : out;
}

export type MasterDashboardTranslate = (
  key: string,
  vars?: Record<string, string | number>,
) => string;

const DASHBOARD_ATTENTION_CODES = new Set([
  'PAST_DUE',
  'RECONCILIATION_DRIFT',
  'PAYMENT_METHOD_MISSING',
]);

export function dashboardAttentionReasonKey(code: string): string {
  if (DASHBOARD_ATTENTION_CODES.has(code)) {
    return `master.dashboard.attention.${code}`;
  }
  return code;
}

export function translateDashboardAttentionReason(code: string, t: MasterDashboardTranslate): string {
  const key = dashboardAttentionReasonKey(code);
  return key.startsWith('master.') ? t(key) : code;
}

export function dashboardFreshnessKey(code: string): string {
  return `master.dashboard.freshness.${code}`;
}

export function translateDashboardFreshness(code: string, t: MasterDashboardTranslate): string {
  const key = dashboardFreshnessKey(code);
  const translated = t(key);
  return translated !== key ? translated : code;
}

export function formatDurationSinceLocalized(iso: string, t: MasterDashboardTranslate, locale: SupportedLocale): string {
  const unavailable = t('master.dashboard.relative.unavailable');
  return formatDashboardElapsedDuration(
    iso,
    locale,
    {
      minutes: (count) => t('master.dashboard.duration.minutes', { count }),
      hours: (count) => t('master.dashboard.duration.hours', { count }),
      days: (count) => t('master.dashboard.duration.days', { count }),
    },
    unavailable,
  );
}

export function formatRelativeSinceLocalized(
  iso: string | null | undefined,
  t: MasterDashboardTranslate,
  locale: SupportedLocale,
): string {
  return formatDashboardRelativeSince(
    iso,
    locale,
    t('master.dashboard.relative.unavailable'),
    t('master.dashboard.relative.justNow'),
  );
}

export function dashboardDomainKey(key: keyof import('./types').DashboardDomainStatusDto): string {
  return `master.dashboard.domain.${key}`;
}

export function buildDrilldownUrl(view: string, params?: Record<string, string>): string {
  const q = new URLSearchParams({ view, ...(params ?? {}) });
  return `/master?${q.toString()}`;
}