/**
 * Master Admin Dashboard operational status contract (P2A).
 * Pure evaluation helpers — not a second platform-health authority.
 */

export type OperationalHealthState =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'CRITICAL'
  | 'UNKNOWN'
  | 'NOT_CONFIGURED'
  | 'NOT_APPLICABLE';

export type OperationalFreshnessState = 'FRESH' | 'STALE' | 'UNAVAILABLE';

export type MetricAvailability = 'AVAILABLE' | 'UNAVAILABLE' | 'NOT_APPLICABLE' | 'INCOMPLETE';

export interface OperationalHealthSignal {
  state: OperationalHealthState;
  /** When false, signal must not participate in aggregation as confirmed health. */
  applicable: boolean;
  /** Required signals with missing observation block HEALTHY aggregation. */
  required?: boolean;
  freshness?: OperationalFreshnessState;
}

const RANK: Record<OperationalHealthState, number> = {
  CRITICAL: 0,
  DEGRADED: 1,
  UNKNOWN: 2,
  HEALTHY: 3,
  NOT_CONFIGURED: 4,
  NOT_APPLICABLE: 5,
};

/** Aggregate applicable required/optional signals (S07–S11). Empty applicable → UNKNOWN. */
export function aggregateOperationalHealth(signals: OperationalHealthSignal[]): OperationalHealthState {
  const applicable = signals.filter((s) => s.applicable && s.state !== 'NOT_APPLICABLE');
  if (applicable.length === 0) return 'UNKNOWN';

  const required = applicable.filter((s) => s.required !== false);
  if (required.length === 0) {
    // Only optional signals — cannot assert platform-wide HEALTHY
    const worst = worstState(applicable.map((s) => s.state));
    return worst === 'HEALTHY' ? 'UNKNOWN' : worst;
  }

  if (required.some((s) => s.state === 'CRITICAL')) return 'CRITICAL';
  if (required.some((s) => s.state === 'DEGRADED')) return 'DEGRADED';

  const anyRequiredUnknown = required.some((s) => s.state === 'UNKNOWN' || s.freshness === 'STALE');
  const allRequiredHealthy = required.every((s) => s.state === 'HEALTHY' && s.freshness !== 'STALE');

  if (!allRequiredHealthy || anyRequiredUnknown) return 'UNKNOWN';
  return 'HEALTHY';
}

function worstState(states: OperationalHealthState[]): OperationalHealthState {
  return states.reduce((a, b) => (RANK[a] <= RANK[b] ? a : b));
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