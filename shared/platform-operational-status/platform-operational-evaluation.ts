import {
  aggregateOperationalHealthResult,
  resolveObservationFreshness,
  type OperationalCoverageState,
  type OperationalHealthSignal,
  type OperationalHealthState,
} from './operational-status-contract';

export type DashboardOverallFromContract = 'healthy' | 'warning' | 'critical' | 'unknown';

export interface QueueMonitoringMeta {
  availability: 'observed' | 'unavailable' | 'workers_not_enabled' | 'partial';
  observedAt?: string;
  scope?: 'replica' | 'platform';
}

export interface PlatformEvaluationInput {
  readinessStatus?: 'ok' | 'degraded' | string | null;
  readinessObservedAt?: string | null;
  queueMonitoring?: QueueMonitoringMeta | null;
  queueCriticalCount?: number;
  queueWarningCount?: number;
  monitoringSystemHealth?: 'healthy' | 'warning' | 'critical' | string | null;
  monitoringObservedAt?: string | null;
  monitoringConfigured?: boolean;
  monitoringRequired?: boolean;
  resilienceOverall?: 'healthy' | 'warning' | 'critical' | 'unknown' | null;
  resilienceObservedAt?: string | null;
  resilienceConfigured?: boolean;
  activeCriticalAlerts?: number;
  alertsObservedAt?: string | null;
  alertsConfigured?: boolean;
  nowMs?: number;
  /** Platform-wide queue coverage required for verified HEALTHY */
  queueCoverageRequired?: boolean;
  /** When true, treat in-flight observations as FRESH without generic TTL (OD3). */
  sameEvaluationPass?: boolean;
}

function readinessToState(status?: string | null): OperationalHealthState {
  if (!status) return 'UNKNOWN';
  if (status === 'ok') return 'HEALTHY';
  if (status === 'degraded') return 'DEGRADED';
  return 'UNKNOWN';
}

function monitoringToState(health?: string | null): OperationalHealthState | null {
  if (!health) return null;
  if (health === 'critical') return 'CRITICAL';
  if (health === 'warning') return 'DEGRADED';
  if (health === 'healthy') return 'HEALTHY';
  return 'UNKNOWN';
}

function resilienceToState(overall?: string | null): OperationalHealthState | null {
  if (!overall || overall === 'unknown') return 'UNKNOWN';
  if (overall === 'critical') return 'CRITICAL';
  if (overall === 'warning') return 'DEGRADED';
  if (overall === 'healthy') return 'HEALTHY';
  return 'UNKNOWN';
}

export function mapAggregateToDashboardOverall(state: OperationalHealthState): DashboardOverallFromContract {
  switch (state) {
    case 'HEALTHY':
      return 'healthy';
    case 'DEGRADED':
      return 'warning';
    case 'CRITICAL':
      return 'critical';
    default:
      return 'unknown';
  }
}

/** Build required platform signals and aggregate — canonical runtime semantics for P2A-R1. */
export function evaluatePlatformOperationalStatus(input: PlatformEvaluationInput): {
  aggregate: OperationalHealthState;
  overall: DashboardOverallFromContract;
  coverage: OperationalCoverageState;
  signals: OperationalHealthSignal[];
} {
  const nowMs = input.nowMs ?? Date.now();
  const samePass = input.sameEvaluationPass ?? false;
  const signals: OperationalHealthSignal[] = [];

  signals.push({
    state: readinessToState(input.readinessStatus),
    applicable: true,
    required: true,
    configured: true,
    freshness: resolveObservationFreshness({
      observedAtIso: input.readinessObservedAt,
      evaluationNowMs: nowMs,
      sameEvaluationPass: samePass,
    }),
  });

  const qm = input.queueMonitoring;
  const queueRequired = input.queueCoverageRequired !== false;

  if (!qm || qm.availability === 'unavailable' || qm.availability === 'partial') {
    signals.push({
      state: 'UNKNOWN',
      applicable: true,
      required: queueRequired,
      configured: true,
      freshness: resolveObservationFreshness({
        observedAtIso: qm?.observedAt,
        evaluationNowMs: nowMs,
        sameEvaluationPass: samePass,
      }),
    });
  } else if (qm.availability === 'workers_not_enabled') {
    signals.push({
      state: 'UNKNOWN',
      applicable: true,
      required: queueRequired,
      configured: true,
      freshness: 'UNAVAILABLE',
    });
    signals.push({
      state: 'UNKNOWN',
      applicable: true,
      required: true,
      configured: true,
      freshness: 'UNAVAILABLE',
    });
  } else if (qm.availability === 'observed') {
    const crit = input.queueCriticalCount ?? 0;
    const warn = input.queueWarningCount ?? 0;
    let qState: OperationalHealthState = 'HEALTHY';
    if (crit > 0) qState = 'CRITICAL';
    else if (warn > 0) qState = 'DEGRADED';
    signals.push({
      state: qState,
      applicable: true,
      required: queueRequired,
      configured: true,
      freshness: resolveObservationFreshness({
        observedAtIso: qm.observedAt,
        evaluationNowMs: nowMs,
        sameEvaluationPass: samePass,
      }),
    });
    if (qm.scope === 'replica') {
      signals.push({
        state: 'UNKNOWN',
        applicable: true,
        required: true,
        configured: true,
        freshness: 'UNAVAILABLE',
      });
    }
  }

  const monitoringRequired = input.monitoringRequired !== false;
  const monitoringConfigured = input.monitoringConfigured === true;
  const mon = monitoringToState(input.monitoringSystemHealth ?? null);

  if (monitoringRequired && !monitoringConfigured) {
    signals.push({
      state: 'NOT_CONFIGURED',
      applicable: true,
      required: true,
      configured: false,
      freshness: 'UNAVAILABLE',
    });
  } else if (mon != null && monitoringConfigured) {
    const monFreshness = resolveObservationFreshness({
      observedAtIso: input.monitoringObservedAt,
      evaluationNowMs: nowMs,
      sameEvaluationPass: samePass,
    });
    const effectiveMonState: OperationalHealthState =
      monFreshness === 'FRESH'
        ? mon
        : mon === 'CRITICAL' || mon === 'DEGRADED'
          ? 'UNKNOWN'
          : mon;
    signals.push({
      state: effectiveMonState,
      applicable: true,
      required: false,
      configured: true,
      freshness: monFreshness,
    });
  }

  const res = resilienceToState(input.resilienceOverall ?? null);
  if (res && input.resilienceConfigured !== false) {
    signals.push({
      state: res,
      applicable: true,
      required: false,
      configured: true,
      freshness: resolveObservationFreshness({
        observedAtIso: input.resilienceObservedAt,
        evaluationNowMs: nowMs,
        sameEvaluationPass: samePass,
      }),
    });
  }

  const alertCount = input.activeCriticalAlerts ?? 0;
  if (input.alertsConfigured) {
    const alertFreshness = resolveObservationFreshness({
      observedAtIso: input.alertsObservedAt,
      evaluationNowMs: nowMs,
      sameEvaluationPass: false,
    });
    const alertState: OperationalHealthState =
      alertFreshness === 'FRESH'
        ? alertCount > 0
          ? 'CRITICAL'
          : 'HEALTHY'
        : alertCount > 0
          ? 'UNKNOWN'
          : 'UNKNOWN';
    signals.push({
      state: alertState,
      applicable: true,
      required: false,
      configured: true,
      freshness: alertFreshness,
    });
  }

  const { aggregate, coverage } = aggregateOperationalHealthResult(signals);
  const overall = mapAggregateToDashboardOverall(aggregate);

  return { aggregate, overall, coverage, signals };
}