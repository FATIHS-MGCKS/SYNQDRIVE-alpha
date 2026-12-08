/**
 * Master Dashboard P2C.3 — canonical consumer-visible status label mapping (OD-P2C-03).
 * Maps API / DTO enum tokens to i18n keys only; never mutates canonical values.
 */
import type { MasterDashboardTranslate } from './dashboard.utils';
import type {
  DashboardDomainStatusLevel,
  DashboardIncidentSeverity,
  DashboardOverallStatus,
} from './types';

export const DASHBOARD_STATUS_UNSUPPORTED_KEY = 'master.dashboard.status.unsupported' as const;
export const DASHBOARD_ATTENTION_UNSUPPORTED_KEY = 'master.dashboard.attention.unsupported' as const;

const KNOWN_ATTENTION_CODES = new Set([
  'PAST_DUE',
  'RECONCILIATION_DRIFT',
  'PAYMENT_METHOD_MISSING',
]);

function normalizeStatusToken(raw: string | null | undefined): string {
  return (raw ?? '').trim().toLowerCase().replace(/-/g, '_');
}

function translateWithPrefix(
  prefix: string,
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
  unsupportedKey: string = DASHBOARD_STATUS_UNSUPPORTED_KEY,
): string {
  const token = normalizeStatusToken(raw);
  if (!token) return t(unsupportedKey);
  const key = `${prefix}.${token}`;
  const out = t(key);
  return out === key ? t(unsupportedKey) : out;
}

export function dashboardAttentionReasonKey(code: string): string {
  return KNOWN_ATTENTION_CODES.has(code)
    ? `master.dashboard.attention.${code}`
    : DASHBOARD_ATTENTION_UNSUPPORTED_KEY;
}

export function translateDashboardAttentionReason(code: string, t: MasterDashboardTranslate): string {
  return t(dashboardAttentionReasonKey(code));
}

export function translateDashboardOverallStatus(
  status: DashboardOverallStatus,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.overall', status, t);
}

export function translateDashboardDomainLevel(
  level: DashboardDomainStatusLevel,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.domainLevel', level, t);
}

export function translateDashboardSeverity(
  severity: DashboardIncidentSeverity | string,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.severity', severity, t);
}

export function translateDashboardReadinessCheckStatus(
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.check.status', raw, t);
}

export function translateDashboardReadinessCheckName(name: string, t: MasterDashboardTranslate): string {
  const token = normalizeStatusToken(name);
  const key = `master.dashboard.check.name.${token}`;
  const out = t(key);
  return out === key ? t(DASHBOARD_STATUS_UNSUPPORTED_KEY) : out;
}

export function translateDashboardTokenHealth(raw: string | null | undefined, t: MasterDashboardTranslate): string {
  return translateWithPrefix('master.dashboard.token', raw, t);
}

export function translateDashboardResilienceComponentStatus(
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.resilienceStatus', raw, t);
}

export function translateDashboardRestoreValidationStatus(
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.restoreValidation', raw, t);
}

export function translateDashboardResilienceSource(
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.resilienceSource', raw, t);
}

export function translateDashboardFreshnessCoverage(
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  const token = normalizeStatusToken(raw);
  if (token === 'fresh' || token === 'ok') {
    return t('master.dashboard.freshnessCoverage.fresh');
  }
  if (token === 'stale' || token === 'failed') {
    return t('master.dashboard.freshnessCoverage.stale');
  }
  if (token === 'unavailable' || token === 'unknown' || token === 'none' || !token) {
    return t('master.dashboard.freshnessCoverage.unavailable');
  }
  return translateWithPrefix('master.dashboard.freshnessCoverage', raw, t);
}

export function translateDashboardQueueRowStatus(
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.queueStatus', raw, t);
}

export function translateDashboardQueueMonitoringAvailability(
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  return translateWithPrefix('master.dashboard.queueMonitoring', raw, t);
}

export function translateDashboardCanonicalAggregate(
  raw: string | null | undefined,
  t: MasterDashboardTranslate,
): string {
  const token = (raw ?? '').trim().toUpperCase().replace(/-/g, '_');
  if (!token) return t(DASHBOARD_STATUS_UNSUPPORTED_KEY);
  const key = `master.dashboard.canonical.${token}`;
  const out = t(key);
  return out === key ? t(DASHBOARD_STATUS_UNSUPPORTED_KEY) : out;
}

/** Localized aria label: domain pill + status level (not color-only). */
export function dashboardDomainStatusAriaLabel(
  domainLabel: string,
  level: DashboardDomainStatusLevel,
  t: MasterDashboardTranslate,
): string {
  return t('master.dashboard.a11y.domainStatus', {
    domain: domainLabel,
    status: translateDashboardDomainLevel(level, t),
  });
}

/** Expand/collapse control for platform status groups. */
export function dashboardPlatformGroupAriaLabel(
  label: string,
  summary: string,
  expanded: boolean,
  t: MasterDashboardTranslate,
): string {
  return t('master.dashboard.a11y.platformGroup', {
    label,
    status: summary,
    state: expanded
      ? t('master.dashboard.a11y.expanded')
      : t('master.dashboard.a11y.collapsed'),
  });
}