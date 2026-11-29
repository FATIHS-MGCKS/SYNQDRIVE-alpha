import {
  evaluatePlatformOperationalStatus,
  type PlatformEvaluationInput,
} from '../../synq/platform-operational-status/operational-status-contract';
import type { QueueMonitoringSnapshot } from '@modules/observability/queue-monitoring.service';
import type { ResilienceStatusDto } from './platform-dashboard.types';

/** Canonical evaluator entry — Platform Operations / Platform Admin projection boundary (PAD-DEC-003). */
export function buildPlatformOperationalEvaluationInput(args: {
  readinessStatus?: string | null;
  readinessObservedAt?: string | null;
  queueSnapshot?: Pick<QueueMonitoringSnapshot, 'availability' | 'observedAt' | 'scope'> | null;
  queueCriticalCount: number;
  queueWarningCount: number;
  monitoring?: { systemHealth?: string; generatedAt?: string } | null;
  alerts?: Array<{ severity: string }> | null;
  resilience?: ResilienceStatusDto | null;
  compositionGeneratedAt: string;
  sameEvaluationPass?: boolean;
}): PlatformEvaluationInput {
  const qm = args.queueSnapshot;
  const alerts = args.alerts ?? [];
  const criticalAlerts = alerts.filter((a) => a.severity === 'critical').length;
  const resilience = args.resilience;

  return {
    readinessStatus: args.readinessStatus ?? null,
    readinessObservedAt: args.readinessObservedAt ?? args.compositionGeneratedAt,
    queueMonitoring: qm
      ? {
          availability: qm.availability,
          observedAt: qm.observedAt,
          scope: qm.scope,
        }
      : null,
    queueCriticalCount: args.queueCriticalCount,
    queueWarningCount: args.queueWarningCount,
    monitoringSystemHealth: args.monitoring?.systemHealth ?? null,
    monitoringObservedAt: args.monitoring?.generatedAt ?? null,
    monitoringConfigured: Boolean(args.monitoring),
    resilienceOverall: resilience?.overall ?? null,
    resilienceObservedAt: resilience?.generatedAt ?? null,
    resilienceConfigured: Boolean(resilience && resilience.source !== 'none'),
    activeCriticalAlerts: criticalAlerts,
    alertsObservedAt: args.compositionGeneratedAt,
    alertsConfigured: args.alerts != null,
    sameEvaluationPass: args.sameEvaluationPass ?? true,
    nowMs: Date.parse(args.compositionGeneratedAt),
  };
}

export function evaluateCanonicalPlatformOperationalStatus(
  input: PlatformEvaluationInput,
) {
  return evaluatePlatformOperationalStatus(input);
}