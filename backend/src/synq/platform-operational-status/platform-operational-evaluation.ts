/** Canonical cross-runtime evaluator implementation (PAD-DEC-003). */
import {
  aggregateOperationalHealthResult,
  resolveObservationFreshness,
  type OperationalCoverageState,
  type OperationalHealthSignal,
  type OperationalHealthState,
} from './operational-status-contract';
import { mergeReplicaCoverageWithOperationalCoverage } from './backend-replica-coverage';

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
  queueCriticalCount?: number | null;
  queueWarningCount?: number | null;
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
  /** @deprecated Use per-source *CollectedInComposition flags. */
  sameEvaluationPass?: boolean;
  /** Source collected during the same composition request (no synthetic timestamps). */
  readinessCollectedInComposition?: boolean;
  queueCollectedInComposition?: boolean;
  monitoringCollectedInComposition?: boolean;
  /** Alert list fetched live in this composition (Alertmanager/query path). */
  alertsLiveCompositionFetch?: boolean;
  resilienceCollectedInComposition?: boolean;
  /** Readiness is replica-local unless platform scope is verified. */
  readinessScope?: 'replica' | 'platform';
  /** PAD-DEC-012 backend replica coverage (P3-PR3). */
  backendReplica?: {
    signal: OperationalHealthSignal;
    expectedCount: number;
    coverageComplete: boolean;
  } | null;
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
  const legacyPass = input.sameEvaluationPass === true;
  const readinessPass = input.readinessCollectedInComposition ?? legacyPass;
  const queuePass = input.queueCollectedInComposition ?? legacyPass;
  /** Historical monitoring window is never FRESH from legacy sameEvaluationPass without an observation time (F05). */
  const monitoringPass = input.monitoringCollectedInComposition === true;
  const resiliencePass = input.resilienceCollectedInComposition ?? legacyPass;
  const signals: OperationalHealthSignal[] = [];

  signals.push({
    state: readinessToState(input.readinessStatus),
    applicable: true,
    required: true,
    configured: true,
    freshness: resolveObservationFreshness({
      observedAtIso: input.readinessObservedAt,
      evaluationNowMs: nowMs,
      sameEvaluationPass: readinessPass,
    }),
  });

  if ((input.readinessScope ?? 'replica') === 'replica') {
    signals.push({
      state: 'UNKNOWN',
      applicable: true,
      required: true,
      configured: true,
      freshness: 'UNAVAILABLE',
    });
  }

  const qm = input.queueMonitoring;
  const queueRequired = input.queueCoverageRequired !== false;

  if (!qm || qm.availability === 'unavailable') {
    signals.push({
      state: 'UNKNOWN',
      applicable: true,
      required: queueRequired,
      configured: true,
      freshness: resolveObservationFreshness({
        observedAtIso: qm?.observedAt,
        evaluationNowMs: nowMs,
        sameEvaluationPass: queuePass,
      }),
    });
  } else if (qm.availability === 'partial') {
    const partialFreshness = resolveObservationFreshness({
      observedAtIso: qm.observedAt,
      evaluationNowMs: nowMs,
      sameEvaluationPass: queuePass,
    });
    const confirmedState: OperationalHealthState =
      input.queueCriticalCount != null && input.queueCriticalCount > 0
        ? 'CRITICAL'
        : input.queueWarningCount != null && input.queueWarningCount > 0
          ? 'DEGRADED'
          : 'UNKNOWN';

    if (confirmedState !== 'UNKNOWN') {
      signals.push({
        state: partialFreshness === 'FRESH' ? confirmedState : 'UNKNOWN',
        applicable: true,
        required: false,
        configured: true,
        freshness: partialFreshness,
      });
    }

    signals.push({
      state: 'UNKNOWN',
      applicable: true,
      required: queueRequired,
      configured: true,
      freshness: 'UNAVAILABLE',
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
    const countsObserved =
      input.queueCriticalCount != null && input.queueWarningCount != null;
    const crit = input.queueCriticalCount;
    const warn = input.queueWarningCount;
    let qState: OperationalHealthState = countsObserved ? 'HEALTHY' : 'UNKNOWN';
    if (crit != null && crit > 0) qState = 'CRITICAL';
    else if (warn != null && warn > 0) qState = 'DEGRADED';
    signals.push({
      state: qState,
      applicable: true,
      required: queueRequired,
      configured: true,
      freshness: resolveObservationFreshness({
        observedAtIso: qm.observedAt,
        evaluationNowMs: nowMs,
        sameEvaluationPass: queuePass,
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
  } else if (monitoringRequired && monitoringConfigured && mon == null) {
    signals.push({
      state: 'UNKNOWN',
      applicable: true,
      required: true,
      configured: true,
      freshness: 'UNAVAILABLE',
    });
  } else if (mon != null && monitoringConfigured) {
    const monFreshness = resolveObservationFreshness({
      observedAtIso: input.monitoringObservedAt,
      evaluationNowMs: nowMs,
      sameEvaluationPass: monitoringPass,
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
      required: true,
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
        sameEvaluationPass: resiliencePass,
      }),
    });
  }

  const alertCount = input.activeCriticalAlerts ?? 0;
  if (input.alertsConfigured) {
    const alertsLive = input.alertsLiveCompositionFetch === true;
    const alertFreshness = resolveObservationFreshness({
      observedAtIso: input.alertsObservedAt,
      evaluationNowMs: nowMs,
      sameEvaluationPass: alertsLive,
    });
    let alertState: OperationalHealthState = 'UNKNOWN';
    if (alertFreshness === 'FRESH' && alertCount > 0) {
      alertState = 'CRITICAL';
    }
    signals.push({
      state: alertState,
      applicable: true,
      required: false,
      configured: true,
      freshness: alertFreshness,
    });
  }

  if (input.backendReplica?.signal) {
    signals.push(input.backendReplica.signal);
  }

  const aggregated = aggregateOperationalHealthResult(signals);
  let coverage: OperationalCoverageState = aggregated.coverage;
  if (input.backendReplica) {
    coverage = mergeReplicaCoverageWithOperationalCoverage(
      aggregated.coverage,
      input.backendReplica.coverageComplete,
      input.backendReplica.expectedCount,
    );
  }
  const aggregate = aggregated.aggregate;
  const overall = mapAggregateToDashboardOverall(aggregate);

  return { aggregate, overall, coverage, signals };
}