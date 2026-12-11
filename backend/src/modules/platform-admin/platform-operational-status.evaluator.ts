import {
  evaluatePlatformOperationalStatus,
  type PlatformEvaluationInput,
} from '../../synq/platform-operational-status';
import type { BackendReplicaCoverageResult } from '../../synq/platform-operational-status/backend-replica-coverage';
import type { QueueMonitoringSnapshot } from '@modules/observability/queue-monitoring.service';
import type { ResilienceStatusDto } from './platform-dashboard.types';

/** Canonical evaluator entry — Platform Operations / Platform Admin projection boundary (PAD-DEC-003). */
export function buildPlatformOperationalEvaluationInput(args: {
  readinessStatus?: string | null;
  readinessObservedAt?: string | null;
  readinessCollectedInComposition?: boolean;
  queueSnapshot?: Pick<QueueMonitoringSnapshot, 'availability' | 'scope'> & {
    observedAt?: string;
  } | null;
  queueCollectedInComposition?: boolean;
  queueCriticalCount: number | null;
  queueWarningCount: number | null;
  monitoringSystemHealth?: string | null;
  monitoringObservedAt?: string | null;
  monitoringConfigured?: boolean;
  monitoringCollectedInComposition?: boolean;
  monitoring?: { recentFailures?: Array<{ startedAt?: string }> } | null;
  alerts?: Array<{ severity: string; lastSeen?: string }> | null;
  alertsObservedAt?: string | null;
  alertsLiveCompositionFetch?: boolean;
  resilience?: ResilienceStatusDto | null;
  resilienceObservedAt?: string | null;
  resilienceCollectedInComposition?: boolean;
  /** Wall-clock for evaluation ordering only — not a source observation timestamp. */
  compositionGeneratedAt: string;
  backendReplica?: BackendReplicaCoverageResult | null;
}): PlatformEvaluationInput {
  const qm = args.queueSnapshot;
  const alerts = args.alerts ?? [];
  const criticalAlerts = alerts.filter((a) => a.severity === 'critical');
  const criticalCount = criticalAlerts.length;
  const resilience = args.resilience;

  let alertsObservedAt = args.alertsObservedAt ?? null;
  if (!alertsObservedAt && criticalAlerts.length > 0 && !args.alertsLiveCompositionFetch) {
    const lastSeens = criticalAlerts
      .map((a) => a.lastSeen)
      .filter((t): t is string => typeof t === 'string' && t.length > 0);
    if (lastSeens.length > 0) {
      alertsObservedAt = lastSeens.reduce((max, t) => (t > max ? t : max));
    }
  }

  const monitoringObservedAt = args.monitoringObservedAt ?? null;

  return {
    readinessStatus: args.readinessStatus ?? null,
    readinessObservedAt: args.readinessObservedAt ?? null,
    readinessCollectedInComposition: args.readinessCollectedInComposition === true,
    readinessScope: 'replica',
    queueMonitoring: qm
      ? {
          availability: qm.availability,
          observedAt: qm.observedAt,
          scope: qm.scope,
        }
      : null,
    queueCollectedInComposition: args.queueCollectedInComposition === true,
    queueCriticalCount: args.queueCriticalCount,
    queueWarningCount: args.queueWarningCount,
    monitoringSystemHealth: args.monitoringSystemHealth ?? null,
    monitoringObservedAt,
    monitoringConfigured: args.monitoringConfigured === true,
    monitoringCollectedInComposition: args.monitoringCollectedInComposition === true,
    monitoringRequired: true,
    resilienceOverall: resilience?.overall ?? null,
    resilienceObservedAt: args.resilienceObservedAt ?? null,
    resilienceConfigured: Boolean(resilience && resilience.source !== 'none'),
    resilienceCollectedInComposition: args.resilienceCollectedInComposition === true,
    activeCriticalAlerts: criticalCount,
    alertsObservedAt,
    alertsConfigured: args.alerts != null,
    alertsLiveCompositionFetch: args.alertsLiveCompositionFetch === true,
    nowMs: Date.parse(args.compositionGeneratedAt),
    backendReplica: args.backendReplica
      ? {
          signal: args.backendReplica.signal,
          expectedCount: args.backendReplica.evidence.expectedMembership.length,
          coverageComplete: args.backendReplica.coverageComplete,
        }
      : null,
  };
}

export function evaluateCanonicalPlatformOperationalStatus(
  input: PlatformEvaluationInput,
) {
  return evaluatePlatformOperationalStatus(input);
}