import {
  resolveObservationFreshness,
  type OperationalCoverageState,
  type OperationalFreshnessState,
  type OperationalHealthState,
} from './operational-status-contract';
import type { ExpectedBackendTarget } from './expected-backend-targets';

export type { ExpectedBackendTarget };

export interface PrometheusUpSample {
  instance: string;
  job: string;
  /** 1 = up, 0 = down */
  up: number;
}

export interface BackendReplicaCoverageEvidence {
  expectedMembership: ExpectedBackendTarget[];
  discoveredTargets: PrometheusUpSample[];
  reachableTargets: PrometheusUpSample[];
  failedTargets: PrometheusUpSample[];
  missingTargets: ExpectedBackendTarget[];
  staleObservation: boolean;
  observedAtIso: string | null;
}

export interface BackendReplicaCoverageResult {
  evidence: BackendReplicaCoverageEvidence;
  coverageComplete: boolean;
  signal: {
    state: OperationalHealthState;
    freshness: OperationalFreshnessState;
    required: true;
    applicable: true;
    configured: true;
  };
}

const BACKEND_REPLICA_TTL_MS = 90_000;

function targetKey(t: { instance: string; job: string }): string {
  return `${t.job}::${t.instance}`;
}

export function evaluateBackendReplicaCoverage(args: {
  expectedMembership: ExpectedBackendTarget[];
  prometheusSamples: PrometheusUpSample[];
  observedAtIso: string | null;
  evaluationNowMs: number;
  collectedInComposition: boolean;
}): BackendReplicaCoverageResult {
  const {
    expectedMembership,
    prometheusSamples,
    observedAtIso,
    evaluationNowMs,
    collectedInComposition,
  } = args;

  const discoveredTargets = prometheusSamples;
  const discoveredKeys = new Set(discoveredTargets.map(targetKey));

  const missingTargets: ExpectedBackendTarget[] = [];
  const reachableTargets: PrometheusUpSample[] = [];
  const failedTargets: PrometheusUpSample[] = [];

  for (const expected of expectedMembership) {
    const match = prometheusSamples.find(
      (s) => s.job === expected.job && s.instance === expected.instance,
    );
    if (!match) {
      missingTargets.push(expected);
      continue;
    }
    if (match.up === 1) {
      reachableTargets.push(match);
    } else {
      failedTargets.push(match);
    }
  }

  for (const sample of prometheusSamples) {
    if (!discoveredKeys.has(targetKey(sample))) {
      discoveredKeys.add(targetKey(sample));
    }
  }

  const freshness = resolveObservationFreshness({
    observedAtIso,
    evaluationNowMs,
    sameEvaluationPass: collectedInComposition,
    staleAfterMs: BACKEND_REPLICA_TTL_MS,
  });

  const staleObservation = freshness === 'STALE';

  const evidence: BackendReplicaCoverageEvidence = {
    expectedMembership,
    discoveredTargets,
    reachableTargets,
    failedTargets,
    missingTargets,
    staleObservation,
    observedAtIso,
  };

  let state: OperationalHealthState = 'UNKNOWN';
  if (expectedMembership.length === 0) {
    state = 'UNKNOWN';
  } else if (missingTargets.length > 0 || failedTargets.length > 0) {
    state = freshness === 'FRESH' ? 'DEGRADED' : 'UNKNOWN';
  } else if (
    reachableTargets.length === expectedMembership.length &&
    freshness === 'FRESH'
  ) {
    state = 'HEALTHY';
  }

  const coverageComplete =
    expectedMembership.length > 0 &&
    missingTargets.length === 0 &&
    failedTargets.length === 0 &&
    freshness === 'FRESH';

  return {
    evidence,
    coverageComplete,
    signal: {
      state,
      freshness,
      required: true,
      applicable: true,
      configured: true,
    },
  };
}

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