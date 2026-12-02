/**
 * OD-P2B-08 — canonical Master Dashboard consumer-safe error contract (PAD-DEC-023).
 * Shared between backend projection and frontend i18n key resolution.
 */

/** Legacy moduleErrors map values — backward compatible through P2B.3. */
export const MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS = {
  TIMEOUT: 'timeout',
  ADMISSION_UNAVAILABLE: 'admission_unavailable',
  DEPENDENCY_UNAVAILABLE: 'dependency_unavailable',
} as const;

export type MasterDashboardLegacyModuleErrorMarker =
  (typeof MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS)[keyof typeof MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS];

export const MASTER_DASHBOARD_CONSUMER_ERROR_CODES = [
  'dependency_timeout',
  'dependency_admission_unavailable',
  'dependency_unavailable',
  'dependency_cancelled',
  'internal_unavailable',
] as const;

export type MasterDashboardConsumerErrorCode =
  (typeof MASTER_DASHBOARD_CONSUMER_ERROR_CODES)[number];

export interface MasterDashboardConsumerModuleErrorDto {
  code: MasterDashboardConsumerErrorCode;
  correlationId: string;
  dependency: string;
}

export const MASTER_DASHBOARD_CONSUMER_OBSERVABILITY_ACCESS_CLASS = 'restricted_operational_runbook' as const;

export interface MasterDashboardConsumerObservabilityDto {
  metricsConfigured: boolean;
  accessClass: typeof MASTER_DASHBOARD_CONSUMER_OBSERVABILITY_ACCESS_CLASS;
  grafanaConfigured: boolean;
  prometheusConfigured: boolean;
  alertmanagerConfigured: boolean;
}

export const MASTER_DASHBOARD_CONSUMER_I18N_ERROR_KEY_PREFIX = 'master.dashboard.error.module' as const;

export function masterDashboardConsumerErrorI18nKey(
  code: MasterDashboardConsumerErrorCode,
): `${typeof MASTER_DASHBOARD_CONSUMER_I18N_ERROR_KEY_PREFIX}.${MasterDashboardConsumerErrorCode}` {
  return `${MASTER_DASHBOARD_CONSUMER_I18N_ERROR_KEY_PREFIX}.${code}`;
}

export function legacyMarkerToConsumerCode(
  marker: string,
): MasterDashboardConsumerErrorCode {
  switch (marker) {
    case MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS.TIMEOUT:
      return 'dependency_timeout';
    case MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS.ADMISSION_UNAVAILABLE:
      return 'dependency_admission_unavailable';
    case MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS.DEPENDENCY_UNAVAILABLE:
      return 'dependency_unavailable';
    default:
      return 'internal_unavailable';
  }
}