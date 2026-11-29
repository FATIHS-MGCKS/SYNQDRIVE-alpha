import {
  evaluatePlatformOperationalStatus,
  type PlatformEvaluationInput,
} from '../../synq/platform-operational-status/operational-status-contract';
import type { QueueMonitoringSnapshot } from '@modules/observability/queue-monitoring.service';
import type { ResilienceStatusDto } from './platform-dashboard.types';

/** Canonical evaluator entry — Platform Operations / Platform Admin projection boundary (PAD-DEC-003). */
export function buildPlatformOperationalEvaluationInput(args: {
  readinessStatus?: string | null;
  /** Authoritative readiness observation time — never substitute composition time (FIX04). */
  readinessObservedAt?: string | null;
  queueSnapshot?: Pick<QueueMonitoringSnapshot, 'availability' | 'scope'> & {
    observedAt?: string;
  } | null;
  queueCriticalCount: number;
  queueWarningCount: number;
  monitoringSystemHealth?: string | null;
  monitoringObservedAt?: string | null;
  monitoringConfigured?: boolean;
  alerts?: Array<{ severity: string; lastSeen?: string }> | null;
  alertsObservedAt?: string | null;
  resilience?: ResilienceStatusDto | null;
  resilienceObservedAt?: string | null;
  /** Wall-clock for evaluation ordering only — not a source observation timestamp. */
  compositionGeneratedAt: string;
  sameEvaluationPass?: boolean;
}): PlatformEvaluationInput {
  const qm = args.queueSnapshot;
  const alerts = args.alerts ?? [];
  const criticalAlerts = alerts.filter((a) => a.severity === 'critical');
  const criticalCount = criticalAlerts.length;
  const resilience = args.resilience;

  let alertsObservedAt = args.alertsObservedAt ?? null;
  if (!alertsObservedAt && criticalAlerts.length > 0) {
    const lastSeens = criticalAlerts
      .map((a) => a.lastSeen)
      .filter((t): t is string => typeof t === 'string' && t.length > 0);
    if (lastSeens.length > 0) {
      alertsObservedAt = lastSeens.reduce((max, t) => (t > max ? t : max));
    }
  }

  return {
    readinessStatus: args.readinessStatus ?? null,
    readinessObservedAt: args.readinessObservedAt ?? null,
    queueMonitoring: qm
      ? {
          availability: qm.availability,
          observedAt: qm.observedAt,
          scope: qm.scope,
        }
      : null,
    queueCriticalCount: args.queueCriticalCount,
    queueWarningCount: args.queueWarningCount,
    monitoringSystemHealth: args.monitoringSystemHealth ?? null,
    monitoringObservedAt: args.monitoringObservedAt ?? null,
    monitoringConfigured: args.monitoringConfigured === true,
    monitoringRequired: true,
    resilienceOverall: resilience?.overall ?? null,
    resilienceObservedAt: args.resilienceObservedAt ?? null,
    resilienceConfigured: Boolean(resilience && resilience.source !== 'none'),
    activeCriticalAlerts: criticalCount,
    alertsObservedAt,
    alertsConfigured: args.alerts != null,
    sameEvaluationPass: args.sameEvaluationPass ?? false,
    nowMs: Date.parse(args.compositionGeneratedAt),
  };
}

export function evaluateCanonicalPlatformOperationalStatus(
  input: PlatformEvaluationInput,
) {
  return evaluatePlatformOperationalStatus(input);
}