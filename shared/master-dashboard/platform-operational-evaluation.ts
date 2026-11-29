import {
  aggregateOperationalHealth,
  type OperationalHealthSignal,
  type OperationalHealthState,
  type OperationalFreshnessState,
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
  resilienceOverall?: 'healthy' | 'warning' | 'critical' | 'unknown' | null;
  nowMs?: number;
  /** Platform-wide queue coverage required for verified HEALTHY */
  queueCoverageRequired?: boolean;
}

const DEFAULT_FRESH_MS = 5 * 60 * 1000;

function freshnessFromIso(iso: string | null | undefined, nowMs: number, maxAgeMs = DEFAULT_FRESH_MS): OperationalFreshnessState {
  if (!iso) return 'UNAVAILABLE';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 'UNAVAILABLE';
  return nowMs - t <= maxAgeMs ? 'FRESH' : 'STALE';
}

function readinessToState(status?: string | null): OperationalHealthState {
  if (!status) return 'UNKNOWN';
  if (status === 'ok') return 'HEALTHY';
  if (status === 'degraded') return 'CRITICAL';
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

/** Build required platform signals and aggregate — canonical runtime semantics for P2A. */
export function evaluatePlatformOperationalStatus(input: PlatformEvaluationInput): {
  aggregate: OperationalHealthState;
  overall: DashboardOverallFromContract;
  signals: OperationalHealthSignal[];
} {
  const nowMs = input.nowMs ?? Date.now();
  const signals: OperationalHealthSignal[] = [];

  signals.push({
    state: readinessToState(input.readinessStatus),
    applicable: true,
    required: true,
    freshness: freshnessFromIso(input.readinessObservedAt, nowMs),
  });

  const qm = input.queueMonitoring;
  const queueRequired = input.queueCoverageRequired !== false;
  if (!qm || qm.availability !== 'observed') {
    signals.push({
      state: qm?.availability === 'workers_not_enabled' ? 'NOT_APPLICABLE' : 'UNKNOWN',
      applicable: qm?.availability === 'workers_not_enabled' ? false : true,
      required: queueRequired,
      freshness: qm?.observedAt ? freshnessFromIso(qm.observedAt, nowMs) : 'UNAVAILABLE',
    });
  } else {
    const crit = input.queueCriticalCount ?? 0;
    const warn = input.queueWarningCount ?? 0;
    let qState: OperationalHealthState = 'HEALTHY';
    if (crit > 0) qState = 'CRITICAL';
    else if (warn > 0) qState = 'DEGRADED';
    signals.push({
      state: qState,
      applicable: true,
      required: queueRequired,
      freshness: freshnessFromIso(qm.observedAt, nowMs),
    });
    if (qm.scope === 'replica') {
      signals.push({
        state: 'UNKNOWN',
        applicable: true,
        required: true,
        freshness: 'UNAVAILABLE',
      });
    }
  }

  const mon = monitoringToState(input.monitoringSystemHealth ?? null);
  if (mon) {
    signals.push({
      state: mon,
      applicable: true,
      required: false,
      freshness: 'FRESH',
    });
  }

  const res = resilienceToState(input.resilienceOverall ?? null);
  if (res) {
    signals.push({
      state: res,
      applicable: true,
      required: false,
      freshness: 'FRESH',
    });
  }

  const aggregate = aggregateOperationalHealth(signals);
  let overall = mapAggregateToDashboardOverall(aggregate);
  if (aggregate === 'CRITICAL') overall = 'critical';
  else if (aggregate === 'DEGRADED' && overall === 'unknown') overall = 'warning';

  return { aggregate, overall, signals };
}