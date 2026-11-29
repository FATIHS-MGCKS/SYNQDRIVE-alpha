/**
 * Canonical platform operational status contract (PAD-DEC-003).
 * Pure helpers — not a runtime authority by themselves.
 */

export type OperationalHealthState =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'CRITICAL'
  | 'UNKNOWN'
  | 'NOT_CONFIGURED'
  | 'NOT_APPLICABLE';

export type OperationalFreshnessState = 'FRESH' | 'STALE' | 'UNAVAILABLE';

export type OperationalCoverageState = 'COMPLETE' | 'INCOMPLETE' | 'NONE' | 'UNKNOWN';

export type MetricAvailability = 'AVAILABLE' | 'UNAVAILABLE' | 'NOT_APPLICABLE' | 'INCOMPLETE';

export interface OperationalHealthSignal {
  /** Observed severity from the source (may be stale). */
  state: OperationalHealthState;
  applicable: boolean;
  /** Required signals must be FRESH and observed to establish HEALTHY. */
  required?: boolean;
  /**
   * Optional signals: when explicitly configured, fresh negative evidence participates.
   * When false, signal must not degrade unrelated domains (OD2 §6–7).
   */
  configured?: boolean;
  freshness?: OperationalFreshnessState;
}

export interface OperationalAggregationResult {
  aggregate: OperationalHealthState;
  coverage: OperationalCoverageState;
}

const SEVERITY_RANK: Record<OperationalHealthState, number> = {
  CRITICAL: 0,
  DEGRADED: 1,
  UNKNOWN: 2,
  HEALTHY: 3,
  NOT_CONFIGURED: 4,
  NOT_APPLICABLE: 5,
};

function participatesInAggregation(signal: OperationalHealthSignal): boolean {
  if (!signal.applicable || signal.state === 'NOT_APPLICABLE') return false;
  if (signal.configured === false) return false;
  return true;
}

/** Fresh confirmed severity for aggregation (F01/F02). Stale critical does not count as current CRITICAL. */
function freshConfirmedSeverity(signal: OperationalHealthSignal): OperationalHealthState | null {
  if (!participatesInAggregation(signal)) return null;
  if (signal.freshness !== 'FRESH') return null;
  if (signal.state === 'CRITICAL' || signal.state === 'DEGRADED') return signal.state;
  return null;
}

function requiredApplicable(signals: OperationalHealthSignal[]): OperationalHealthSignal[] {
  return signals.filter(
    (s) => participatesInAggregation(s) && s.required !== false,
  );
}

function negativeEvidenceSignals(signals: OperationalHealthSignal[]): OperationalHealthSignal[] {
  return signals.filter((s) => {
    if (!participatesInAggregation(s)) return false;
    if (s.required !== false) return true;
    return s.configured === true;
  });
}

export function aggregateOperationalHealthResult(
  signals: OperationalHealthSignal[],
): OperationalAggregationResult {
  const participating = signals.filter(participatesInAggregation);
  if (participating.length === 0) {
    return { aggregate: 'UNKNOWN', coverage: 'NONE' };
  }

  const negativePool = negativeEvidenceSignals(signals);
  const freshSeverities = negativePool
    .map(freshConfirmedSeverity)
    .filter((s): s is OperationalHealthState => s != null);

  const required = requiredApplicable(signals);
  const requiredIncomplete = required.some(
    (s) =>
      s.freshness !== 'FRESH' ||
      s.state === 'UNKNOWN' ||
      s.state === 'NOT_CONFIGURED',
  );
  const requiredFreshHealthy =
    required.length > 0 &&
    required.every((s) => s.freshness === 'FRESH' && s.state === 'HEALTHY');

  const coverage: OperationalCoverageState =
    required.length === 0
      ? 'UNKNOWN'
      : requiredIncomplete
        ? 'INCOMPLETE'
        : requiredFreshHealthy
          ? 'COMPLETE'
          : 'INCOMPLETE';

  if (freshSeverities.includes('CRITICAL')) {
    return { aggregate: 'CRITICAL', coverage };
  }
  if (freshSeverities.includes('DEGRADED')) {
    return { aggregate: 'DEGRADED', coverage };
  }

  if (requiredFreshHealthy && !requiredIncomplete) {
    return { aggregate: 'HEALTHY', coverage: 'COMPLETE' };
  }

  return { aggregate: 'UNKNOWN', coverage };
}

/** Aggregate applicable signals (S07–S11, A01–A20). Empty applicable → UNKNOWN. */
export function aggregateOperationalHealth(signals: OperationalHealthSignal[]): OperationalHealthState {
  return aggregateOperationalHealthResult(signals).aggregate;
}

export function mapDashboardOverallToNavState(
  overall: 'healthy' | 'warning' | 'critical' | 'unknown' | null | undefined,
): {
  platformHealthy: boolean;
  platformCritical: boolean;
  platformUnknown: boolean;
} {
  if (!overall) {
    return { platformHealthy: false, platformCritical: false, platformUnknown: true };
  }
  if (overall === 'healthy') {
    return { platformHealthy: true, platformCritical: false, platformUnknown: false };
  }
  if (overall === 'critical') {
    return { platformHealthy: false, platformCritical: true, platformUnknown: false };
  }
  if (overall === 'warning') {
    return { platformHealthy: false, platformCritical: false, platformUnknown: false };
  }
  return { platformHealthy: false, platformCritical: false, platformUnknown: true };
}

export function mapDimoDeveloperTokenStatus(
  developerStatus: 'VALID' | 'EXPIRED' | 'ERROR' | 'NEVER_ACQUIRED' | undefined,
): 'valid' | 'expired' | 'error' | 'never_acquired' | 'unknown' {
  switch (developerStatus) {
    case 'VALID':
      return 'valid';
    case 'EXPIRED':
      return 'expired';
    case 'ERROR':
      return 'error';
    case 'NEVER_ACQUIRED':
      return 'never_acquired';
    default:
      return 'unknown';
  }
}

export type QueueMonitoringAvailability =
  | 'observed'
  | 'unavailable'
  | 'workers_not_enabled'
  | 'partial';

/** OD3: no generic TTL; without authoritative staleAfterMs only same-evaluation observations are FRESH. */
export function resolveObservationFreshness(input: {
  observedAtIso?: string | null;
  evaluationNowMs: number;
  staleAfterMs?: number | null;
  sameEvaluationPass?: boolean;
}): OperationalFreshnessState {
  const { observedAtIso, evaluationNowMs, staleAfterMs, sameEvaluationPass } = input;
  if (!observedAtIso) return 'UNAVAILABLE';
  const observedMs = Date.parse(observedAtIso);
  if (!Number.isFinite(observedMs)) return 'UNAVAILABLE';

  if (staleAfterMs != null && staleAfterMs > 0) {
    return evaluationNowMs - observedMs <= staleAfterMs ? 'FRESH' : 'STALE';
  }

  if (sameEvaluationPass === true || Math.abs(evaluationNowMs - observedMs) <= 5_000) {
    return 'FRESH';
  }

  return 'STALE';
}

export function worstOperationalState(states: OperationalHealthState[]): OperationalHealthState {
  return states.reduce((a, b) => (SEVERITY_RANK[a] <= SEVERITY_RANK[b] ? a : b));
}