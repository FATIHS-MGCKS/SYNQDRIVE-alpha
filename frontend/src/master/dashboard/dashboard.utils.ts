import type { DashboardDomainStatusLevel, DashboardOverallStatus } from './types';
import type { StatusTone } from '../../components/patterns';
import { getFormattingLocale, type SupportedLocale } from '../../i18n/locales';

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

export { formatRelativeDe } from '../../components/patterns/format-utils';

export function formatObservationTimeForLocale(iso: string, locale: SupportedLocale): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toLocaleString(getFormattingLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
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

export function formatDurationSinceLocalized(iso: string, t: MasterDashboardTranslate): string {
  const start = new Date(iso).getTime();
  if (!Number.isFinite(start)) return t('master.dashboard.relative.unavailable');
  const diffMs = Math.max(0, Date.now() - start);
  const min = Math.floor(diffMs / 60000);
  if (min < 60) return t('master.dashboard.duration.minutes', { count: min });
  const h = Math.floor(min / 60);
  if (h < 48) return t('master.dashboard.duration.hours', { count: h });
  return t('master.dashboard.duration.days', { count: Math.floor(h / 24) });
}

export function formatRelativeSinceLocalized(
  iso: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  if (!iso) return t('master.dashboard.relative.unavailable');
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return t('master.dashboard.relative.unavailable');
  if (diff < 0) return t('master.dashboard.relative.justNow');
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return t('master.dashboard.relative.secondsAgo', { count: sec });
  if (sec < 3600) return t('master.dashboard.relative.minutesAgo', { count: Math.floor(sec / 60) });
  if (sec < 86400) return t('master.dashboard.relative.hoursAgo', { count: Math.floor(sec / 3600) });
  return t('master.dashboard.relative.daysAgo', { count: Math.floor(sec / 86400) });
}

export function dashboardDomainKey(key: keyof import('./types').DashboardDomainStatusDto): string {
  return `master.dashboard.domain.${key}`;
}

export function buildDrilldownUrl(view: string, params?: Record<string, string>): string {
  const q = new URLSearchParams({ view, ...(params ?? {}) });
  return `/master?${q.toString()}`;
}