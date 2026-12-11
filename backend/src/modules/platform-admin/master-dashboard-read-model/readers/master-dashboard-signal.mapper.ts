import type { DependencyStatus } from '@modules/health/health.service';
import {
  mapDimoDeveloperTokenStatus,
  type OperationalFreshnessState,
  type OperationalHealthState,
  resolveObservationFreshness,
} from '../../../../synq/platform-operational-status/operational-status-contract';
import type { TokenHealthSnapshot } from '../../../dimo/dimo-auth.service';
import type { QueueMonitoringSnapshot } from '@modules/observability/queue-monitoring.service';
import { MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS } from './master-dashboard-signal.ttl';
import type { MasterDashboardOperationalSignalSnapshot } from './master-dashboard-operational-signal.types';

function freshnessAt(
  observedAtIso: string | null | undefined,
  evaluationNowMs: number,
  staleAfterMs: number,
): OperationalFreshnessState {
  return resolveObservationFreshness({
    observedAtIso: observedAtIso ?? null,
    evaluationNowMs,
    staleAfterMs,
    sameEvaluationPass: true,
  });
}

function dependencyHealthState(check: DependencyStatus | undefined): OperationalHealthState {
  if (!check) return 'UNKNOWN';
  if (check.status === 'error') return 'CRITICAL';
  return 'HEALTHY';
}

export function mapReadinessSignals(input: {
  readiness: { status: 'ok' | 'degraded'; checks: Record<string, DependencyStatus>; checkedAt?: string };
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot[] {
  const { readiness, evaluationNowMs } = input;
  const observedAt = readiness.checkedAt ?? new Date(evaluationNowMs).toISOString();
  const apiFreshness = freshnessAt(
    observedAt,
    evaluationNowMs,
    MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS.apiReadiness,
  );
  const apiState: OperationalHealthState =
    readiness.status === 'ok' ? 'HEALTHY' : 'DEGRADED';

  const postgresCheck = readiness.checks.postgres;
  const redisCheck = readiness.checks.redis;

  return [
    {
      rowId: 1,
      signalKey: 'api_readiness',
      required: true,
      configured: true,
      sourceObservedAt: observedAt,
      freshness: apiFreshness,
      state: apiState,
    },
    {
      rowId: 2,
      signalKey: 'postgres',
      required: true,
      configured: true,
      sourceObservedAt: observedAt,
      freshness: freshnessAt(
        observedAt,
        evaluationNowMs,
        MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS.postgres,
      ),
      state: dependencyHealthState(postgresCheck),
    },
    {
      rowId: 3,
      signalKey: 'redis',
      required: true,
      configured: true,
      sourceObservedAt: observedAt,
      freshness: freshnessAt(
        observedAt,
        evaluationNowMs,
        MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS.redis,
      ),
      state: dependencyHealthState(redisCheck),
    },
  ];
}

export function mapQueueSignal(input: {
  snapshot: QueueMonitoringSnapshot;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { snapshot, evaluationNowMs } = input;
  const observed = snapshot.availability === 'observed' || snapshot.availability === 'partial';
  const freshness = freshnessAt(
    snapshot.observedAt,
    evaluationNowMs,
    MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS.queueCounts,
  );

  let state: OperationalHealthState = 'UNKNOWN';
  if (!observed) {
    state = 'UNKNOWN';
  } else {
    const critical = snapshot.queues.some(
      (q) => q.observation === 'observed' && q.status === 'critical',
    );
    const warning = snapshot.queues.some(
      (q) => q.observation === 'observed' && q.status === 'warning',
    );
    if (critical) state = 'CRITICAL';
    else if (warning) state = 'DEGRADED';
    else state = 'HEALTHY';
  }

  return {
    rowId: 6,
    signalKey: 'queue_counts',
    required: true,
    configured: true,
    sourceObservedAt: observed ? snapshot.observedAt : null,
    freshness: observed ? freshness : 'UNAVAILABLE',
    state,
    details: {
      availability: snapshot.availability,
      scope: snapshot.scope,
      reason: snapshot.reason,
    },
  };
}

export function mapDimoTokenSignal(input: {
  snapshot: Pick<TokenHealthSnapshot, 'developer'>;
  dimoConfigured: boolean;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { snapshot, dimoConfigured, evaluationNowMs } = input;
  const mapped = mapDimoDeveloperTokenStatus(snapshot.developer.status);
  const observedAt =
    snapshot.developer.lastAcquiredAt ?? snapshot.developer.expiresAt ?? null;

  let state: OperationalHealthState = 'UNKNOWN';
  if (!dimoConfigured) {
    state = 'NOT_CONFIGURED';
  } else {
    switch (mapped) {
      case 'valid':
        state = 'HEALTHY';
        break;
      case 'expired':
      case 'error':
        state = 'CRITICAL';
        break;
      case 'never_acquired':
        state = 'UNKNOWN';
        break;
      default:
        state = 'UNKNOWN';
    }
  }

  const ttlMs =
    snapshot.developer.ttlRemainingSeconds != null
      ? snapshot.developer.ttlRemainingSeconds * 1000
      : MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS.apiReadiness;

  return {
    rowId: 10,
    signalKey: 'dimo_developer_token',
    required: dimoConfigured,
    configured: dimoConfigured,
    sourceObservedAt: dimoConfigured ? observedAt : null,
    freshness: dimoConfigured
      ? freshnessAt(observedAt, evaluationNowMs, ttlMs)
      : 'UNAVAILABLE',
    state,
    details: {
      mappedDeveloperStatus: mapped,
      developerStatus: snapshot.developer.status,
    },
  };
}