import type { AdminBillingOverviewSnapshot, MasterDashboardOperationalDto } from './types';

export type QueueRow = {
  failed?: number;
  waiting?: number;
  status?: string;
  observation?: string;
};

export function getQueueMonitoringState(platformHealth: Record<string, unknown> | null | undefined): {
  availability: 'observed' | 'unavailable' | 'workers_not_enabled' | 'unknown';
  queues: QueueRow[];
} {
  if (!platformHealth) {
    return { availability: 'unknown', queues: [] };
  }
  const qm = platformHealth.queueMonitoring as { availability?: string } | undefined;
  const queues = (platformHealth.queues as QueueRow[] | undefined) ?? [];
  const availability = (qm?.availability ??
    (queues.some((q) => q.observation === 'observed')
      ? 'observed'
      : queues.some((q) => q.status === 'unavailable')
        ? 'unavailable'
        : 'unknown')) as 'observed' | 'unavailable' | 'workers_not_enabled' | 'unknown';
  return { availability, queues };
}

export function sumObservedQueueMetrics(queues: QueueRow[]): {
  failedJobs: number | null;
  waitingJobs: number | null;
  queueCritical: number | null;
} {
  const observed = queues.filter((q) => q.observation !== 'unavailable' && q.status !== 'unavailable');
  if (observed.length === 0) return { failedJobs: null, waitingJobs: null, queueCritical: null };
  return {
    failedJobs: observed.reduce((s, q) => s + (q.failed ?? 0), 0),
    waitingJobs: observed.reduce((s, q) => s + (q.waiting ?? 0), 0),
    queueCritical: observed.filter((q) => q.status === 'critical').length,
  };
}

export function billingMetricValue(
  billing: AdminBillingOverviewSnapshot | null | undefined,
  key: keyof Pick<
    AdminBillingOverviewSnapshot,
    'reconciliationDrifts' | 'failedPayments' | 'failedEmailDeliveries' | 'stripeSyncErrors'
  >,
): number | null {
  if (!billing) return null;
  const v = billing[key];
  return v == null ? null : v;
}

export function readinessPresentation(readiness?: { status?: string } | null): {
  summaryKey: 'ok' | 'degraded' | 'unknown';
  tone: 'success' | 'warning' | 'critical' | 'neutral';
} {
  if (!readiness?.status) return { summaryKey: 'unknown', tone: 'neutral' };
  if (readiness.status === 'ok') return { summaryKey: 'ok', tone: 'success' };
  if (readiness.status === 'degraded') return { summaryKey: 'degraded', tone: 'warning' };
  return { summaryKey: 'unknown', tone: 'neutral' };
}

export function externalServicesTone(data: MasterDashboardOperationalDto): 'success' | 'warning' | 'critical' | 'neutral' {
  const dimo = data.domainStatus.dimo;
  const billing = data.domainStatus.billing;
  const billingUnavailable = !data.billing;
  const connectivityUnavailable = !data.connectivity;
  if (billingUnavailable && connectivityUnavailable) return 'neutral';
  if (dimo === 'critical' || billing === 'critical') return 'critical';
  if (dimo === 'warning' || billing === 'warning' || billingUnavailable || connectivityUnavailable) {
    return 'warning';
  }
  if (dimo === 'unknown') return 'neutral';
  return 'success';
}

export function backupOverallPresentation(resilience: MasterDashboardOperationalDto['resilience']): {
  labelKey: string;
  tone: 'success' | 'warning' | 'critical' | 'neutral';
  showHealthyClaim: boolean;
} {
  if (resilience.restoreValidation?.status === 'unknown' && resilience.postgres.status === 'ok') {
    return { labelKey: 'master.dashboard.backup.restoreUnknown', tone: 'neutral', showHealthyClaim: false };
  }
  if (resilience.overall === 'healthy') {
    return { labelKey: 'master.dashboard.backup.postgresOkOnly', tone: 'neutral', showHealthyClaim: false };
  }
  if (resilience.overall === 'unknown') {
    return { labelKey: 'master.dashboard.backup.notReported', tone: 'neutral', showHealthyClaim: false };
  }
  return {
    labelKey: `master.dashboard.backup.overall.${resilience.overall}`,
    tone:
      resilience.overall === 'critical'
        ? 'critical'
        : resilience.overall === 'warning'
          ? 'warning'
          : 'neutral',
    showHealthyClaim: false,
  };
}

export function incidentsObservationTimestamp(data: MasterDashboardOperationalDto): string {
  const obs = (data as MasterDashboardOperationalDto & {
    observations?: { incidentsEvaluatedAt?: string };
  }).observations;
  return obs?.incidentsEvaluatedAt ?? data.generatedAt;
}