import type { QueueMonitoringSnapshot } from '@modules/observability/queue-monitoring.service';
import type { PlatformHealthProjectionSource } from '../../../../synq/platform-operational-status/dashboard-projection.types';

/** Minimal platform-health shape for `buildDashboardIncidents` without PlatformAdminService. */
export function buildPlatformHealthProjectionForIncidents(input: {
  queueSnapshot: QueueMonitoringSnapshot;
}): PlatformHealthProjectionSource {
  const availability =
    input.queueSnapshot.availability === 'observed' || input.queueSnapshot.availability === 'partial'
      ? 'observed'
      : 'unavailable';

  return {
    queueMonitoring: { availability },
    queues: input.queueSnapshot.queues.map((q) => ({
      status: q.status === 'critical' ? 'critical' : 'ok',
      observation: q.observation,
      failed: q.failed,
    })),
    alerts: [],
  };
}