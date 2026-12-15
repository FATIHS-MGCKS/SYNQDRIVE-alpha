/**
 * PAD-DEC-014 / P6-INC-01 — stable incident source identities for dashboard projection.
 * Format: `{domain}:{signalRow}:{stableKey}` (operational signal contract §12).
 * stableKey must not include presentation copy (summaries, locale, counts).
 */
export function formatDashboardIncidentSourceId(
  domain: string,
  signalRow: number,
  stableKey: string,
): string {
  const normalizedDomain = domain.replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'technical';
  const key = stableKey
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 120);
  return `${normalizedDomain}:${signalRow}:${key || 'unknown'}`;
}

/** Canonical stable keys — single source for buildDashboardIncidents + Action Center sourceId. */
export const DASHBOARD_INCIDENT_SOURCE_IDS = {
  workersQueueCritical: formatDashboardIncidentSourceId('technical', 6, 'queue-critical'),
  billingFailedPayments: formatDashboardIncidentSourceId('commercial', 14, 'failed-payments'),
  billingReconciliationDrifts: formatDashboardIncidentSourceId('commercial', 15, 'reconciliation-drifts'),
  billingPastDueSubscriptions: formatDashboardIncidentSourceId('commercial', 14, 'past-due-subscriptions'),
  billingStripeSyncErrors: formatDashboardIncidentSourceId('commercial', 14, 'stripe-sync-errors'),
  resilienceOverallCritical: formatDashboardIncidentSourceId('resilience', 17, 'overall-critical'),
  resilienceOverallWarning: formatDashboardIncidentSourceId('resilience', 18, 'overall-warning'),
  resilienceRestoreValidationUnknown: formatDashboardIncidentSourceId('resilience', 19, 'restore-validation-unknown'),
  supportCriticalOpen: formatDashboardIncidentSourceId('support', 16, 'critical-open'),
} as const;

export function dashboardAlertIncidentSourceId(
  incidentSourceKey: string,
  affectedComponent: string,
): string {
  const componentKey =
    affectedComponent &&
    (['Polling', 'Workers', 'Platform'] as readonly string[]).includes(affectedComponent)
      ? affectedComponent
      : 'Platform';
  return formatDashboardIncidentSourceId('technical', 9, `${incidentSourceKey}:${componentKey}`);
}