import type { QueueJobCounts, QueueMonitoringSnapshot } from '@modules/observability/queue-monitoring.service';
import {
  QUEUE_MONITORING_DELAYED_CRITICAL_ABOVE,
  QUEUE_MONITORING_DELAYED_WARNING_ABOVE,
  QUEUE_MONITORING_WAITING_WARNING_ABOVE,
} from '@modules/observability/queue-monitoring-thresholds';
import type {
  MasterDashboardProcessingAggregateQueueAttentionV1,
  MasterDashboardProcessingMonitoringAvailabilityV1,
  MasterDashboardProcessingQueueRowV1,
  MasterDashboardProcessingWorkerStateV1,
} from './master-dashboard-processing-section.types';

export function masterDashboardProcessingThresholdPolicy() {
  return {
    delayedCriticalAbove: QUEUE_MONITORING_DELAYED_CRITICAL_ABOVE,
    delayedWarningAbove: QUEUE_MONITORING_DELAYED_WARNING_ABOVE,
    waitingWarningAbove: QUEUE_MONITORING_WAITING_WARNING_ABOVE,
  };
}

export function mapQueueRowToProcessingPresentation(
  row: QueueJobCounts,
): MasterDashboardProcessingQueueRowV1 {
  return {
    queue: row.queue,
    waiting: row.waiting,
    active: row.active,
    delayed: row.delayed,
    failed: row.failed,
    completed: row.completed,
    paused: row.paused,
    status: row.status,
    observation: row.observation,
  };
}

export function aggregateQueueAttentionFromRows(
  rows: MasterDashboardProcessingQueueRowV1[],
  monitoringAvailability: MasterDashboardProcessingMonitoringAvailabilityV1,
): MasterDashboardProcessingAggregateQueueAttentionV1 {
  if (
    monitoringAvailability === 'unavailable' ||
    monitoringAvailability === 'workers_not_enabled'
  ) {
    return 'unknown';
  }
  const observed = rows.filter((r) => r.observation === 'observed');
  if (observed.length === 0) return 'unknown';
  if (observed.some((r) => r.status === 'critical')) return 'critical';
  if (observed.some((r) => r.status === 'warning')) return 'warning';
  return 'none';
}

export function mapMonitoringAvailability(
  snapshot: QueueMonitoringSnapshot,
): MasterDashboardProcessingMonitoringAvailabilityV1 {
  if (snapshot.availability === 'workers_not_enabled') return 'workers_not_enabled';
  return snapshot.availability;
}

/** P6-QUE-01 / signal contract §4 — queue depth ≠ replica worker liveness. */
export function deriveWorkerRuntimeState(input: {
  workersEnabled: boolean;
  snapshot: QueueMonitoringSnapshot;
}): MasterDashboardProcessingWorkerStateV1 {
  if (!input.workersEnabled) {
    return 'NOT_APPLICABLE';
  }
  if (input.snapshot.availability === 'unavailable') {
    return 'UNKNOWN';
  }
  if (input.snapshot.availability === 'partial') {
    return 'DEGRADED';
  }
  return 'HEALTHY';
}