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

/** Genuinely out of scope for this deployment (not “missing required monitoring”). */
function isGenuinelyNonApplicable(signal: OperationalHealthSignal): boolean {
  return !signal.applicable || signal.state === 'NOT_APPLICABLE';
}

/** Optional domains left unconfigured must not degrade unrelated signals (OD2 §7). */
function isOptionalUnconfigured(signal: OperationalHealthSignal): boolean {
  return signal.required === false && signal.configured === false;
}

/** Severity pool: required signals always participate; optional only when configured. */
function participatesInSeverityAggregation(signal: OperationalHealthSignal): boolean {
  if (isGenuinelyNonApplicable(signal)) return false;
  if (isOptionalUnconfigured(signal)) return false;
  return true;
}

/** Fresh confirmed severity for aggregation (F01/F02). Stale critical does not count as current CRITICAL. */
function freshConfirmedSeverity(signal: OperationalHealthSignal): OperationalHealthState | null {
  if (!participatesInSeverityAggregation(signal)) return null;
  if (signal.freshness !== 'FRESH') return null;
  if (signal.state === 'CRITICAL' || signal.state === 'DEGRADED') return signal.state;
  return null;
}

/** All required applicable signals — includes required unconfigured (FIX01). */
function requiredSignalsForCoverage(signals: OperationalHealthSignal[]): OperationalHealthSignal[] {
  return signals.filter((s) => !isGenuinelyNonApplicable(s) && s.required !== false);
}

function isRequiredObservationComplete(signal: OperationalHealthSignal): boolean {
  return (
    signal.freshness === 'FRESH' &&
    signal.state !== 'UNKNOWN' &&
    signal.state !== 'NOT_CONFIGURED'
  );
}

function negativeEvidenceSignals(signals: OperationalHealthSignal[]): OperationalHealthSignal[] {
  return signals.filter((s) => participatesInSeverityAggregation(s));
}

export function aggregateOperationalHealthResult(
  signals: OperationalHealthSignal[],
): OperationalAggregationResult {
  const required = requiredSignalsForCoverage(signals);
  const hasAnyParticipating =
    signals.some((s) => !isGenuinelyNonApplicable(s)) && signals.length > 0;

  if (!hasAnyParticipating) {
    return { aggregate: 'UNKNOWN', coverage: 'NONE' };
  }

  const coverage: OperationalCoverageState =
    required.length === 0
      ? 'UNKNOWN'
      : required.every(isRequiredObservationComplete)
        ? 'COMPLETE'
        : 'INCOMPLETE';

  const freshSeverities = negativeEvidenceSignals(signals)
    .map(freshConfirmedSeverity)
    .filter((s): s is OperationalHealthState => s != null);

  if (freshSeverities.includes('CRITICAL')) {
    return { aggregate: 'CRITICAL', coverage };
  }
  if (freshSeverities.includes('DEGRADED')) {
    return { aggregate: 'DEGRADED', coverage };
  }

  const allRequiredFreshHealthy =
    required.length > 0 &&
    coverage === 'COMPLETE' &&
    required.every((s) => s.freshness === 'FRESH' && s.state === 'HEALTHY');

  if (allRequiredFreshHealthy) {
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

/**
 * OD3: no generic TTL and no clock-skew tolerance.
 * Without authoritative staleAfterMs, FRESH requires sameEvaluationPass and a valid source timestamp
 * (or sameEvaluationPass alone when the source does not emit timestamps but was read in-pass).
 */
export function resolveObservationFreshness(input: {
  observedAtIso?: string | null;
  evaluationNowMs: number;
  staleAfterMs?: number | null;
  sameEvaluationPass?: boolean;
}): OperationalFreshnessState {
  const { observedAtIso, evaluationNowMs, staleAfterMs, sameEvaluationPass } = input;

  if (!observedAtIso) {
    return sameEvaluationPass === true ? 'FRESH' : 'UNAVAILABLE';
  }

  const observedMs = Date.parse(observedAtIso);
  if (!Number.isFinite(observedMs)) {
    return 'UNAVAILABLE';
  }

  if (observedMs > evaluationNowMs) {
    return 'UNAVAILABLE';
  }

  if (staleAfterMs != null && staleAfterMs > 0) {
    return evaluationNowMs - observedMs <= staleAfterMs ? 'FRESH' : 'STALE';
  }

  if (sameEvaluationPass === true) {
    return observedMs <= evaluationNowMs ? 'FRESH' : 'UNAVAILABLE';
  }

  return 'STALE';
}

export function worstOperationalState(states: OperationalHealthState[]): OperationalHealthState {
  return states.reduce((a, b) => (SEVERITY_RANK[a] <= SEVERITY_RANK[b] ? a : b));
}

/** PAD-DEC-012: merge backend replica completeness into platform coverage (cross-runtime). */
export function mergeReplicaCoverageWithOperationalCoverage(
  operationalCoverage: OperationalCoverageState,
  replicaCoverageComplete: boolean,
  expectedCount: number,
): OperationalCoverageState {
  if (expectedCount === 0) return 'INCOMPLETE';
  if (!replicaCoverageComplete) return 'INCOMPLETE';
  if (operationalCoverage === 'COMPLETE') return 'COMPLETE';
  return operationalCoverage;
}