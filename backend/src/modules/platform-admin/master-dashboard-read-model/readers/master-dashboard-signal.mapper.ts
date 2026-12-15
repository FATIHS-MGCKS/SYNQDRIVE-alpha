import type { DependencyStatus } from '@modules/health/health.service';
import {
  mapDimoDeveloperTokenStatus,
  type OperationalFreshnessState,
  type OperationalHealthState,
  resolveObservationFreshness,
} from '../../../../synq/platform-operational-status/operational-status-contract';
import type { TokenHealthSnapshot } from '../../../dimo/dimo-auth.service';
import type { QueueMonitoringSnapshot } from '@modules/observability/queue-monitoring.service';
import type { ResilienceStatusDto } from '../../../../synq/platform-operational-status/dashboard-projection.types';
import type { PlatformOpsAlertmanagerSummaryDto } from '../../platform-ops.types';
import {
  MASTER_DASHBOARD_P3_PR2_SIGNAL_TTL_MS,
  MASTER_DASHBOARD_P6_PR4_SIGNAL_TTL_MS,
  MASTER_DASHBOARD_P6_PR5_SIGNAL_TTL_MS,
} from './master-dashboard-signal.ttl';
import type { MasterDashboardOperationalSignalSnapshot } from './master-dashboard-operational-signal.types';
import type {
  DimoPollingObservation,
  DimoR9WebhookObservation,
  HighMobilityIngestionObservation,
  IntegrationSignalError,
  IntegrationSignalResult,
} from '../ports/integration-signal.types';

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

function mapR9OverallToHealth(overall: string): OperationalHealthState {
  switch (overall) {
    case 'HEALTHY':
      return 'HEALTHY';
    case 'CRITICAL':
      return 'CRITICAL';
    case 'DEGRADED':
    case 'STALE':
      return 'DEGRADED';
    case 'NOT_CONFIGURED':
      return 'NOT_CONFIGURED';
    default:
      return 'UNKNOWN';
  }
}

export function mapDimoPollingSignal(input: {
  result: IntegrationSignalResult<DimoPollingObservation>;
  dimoConfigured: boolean;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { result, dimoConfigured, evaluationNowMs } = input;
  if (!result.ok) {
    return {
      rowId: 11,
      signalKey: 'dimo_polling',
      required: true,
      configured: dimoConfigured,
      sourceObservedAt: null,
      freshness: 'UNAVAILABLE',
      state: 'UNKNOWN',
      details: { portError: result.error },
    };
  }
  const observedAt = result.value.observedAt;
  const observed = Boolean(observedAt);
  let state: OperationalHealthState = 'UNKNOWN';
  if (!dimoConfigured) {
    state = 'NOT_CONFIGURED';
  } else if (!observed) {
    state = 'UNKNOWN';
  } else {
    const freshness = freshnessAt(
      observedAt,
      evaluationNowMs,
      MASTER_DASHBOARD_P6_PR4_SIGNAL_TTL_MS.dimoPolling,
    );
    state = freshness === 'STALE' ? 'DEGRADED' : 'HEALTHY';
  }
  return {
    rowId: 11,
    signalKey: 'dimo_polling',
    required: true,
    configured: dimoConfigured,
    sourceObservedAt: observed ? observedAt : null,
    freshness: observed
      ? freshnessAt(observedAt, evaluationNowMs, MASTER_DASHBOARD_P6_PR4_SIGNAL_TTL_MS.dimoPolling)
      : 'UNAVAILABLE',
    state,
  };
}

export function mapDimoR9WebhookSignal(input: {
  result: IntegrationSignalResult<DimoR9WebhookObservation>;
  dimoConfigured: boolean;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { result, dimoConfigured, evaluationNowMs } = input;
  if (!result.ok) {
    return {
      rowId: 12,
      signalKey: 'dimo_r9_webhook',
      required: false,
      configured: dimoConfigured,
      sourceObservedAt: null,
      freshness: 'UNAVAILABLE',
      state: 'UNKNOWN',
      details: { portError: result.error },
    };
  }
  const { checkedAt, overall, isStale } = result.value;
  const ttlMs = isStale
    ? MASTER_DASHBOARD_P6_PR4_SIGNAL_TTL_MS.dimoR9WebhookStale
    : MASTER_DASHBOARD_P6_PR4_SIGNAL_TTL_MS.dimoR9WebhookFresh;
  const freshness =
    checkedAt != null ? freshnessAt(checkedAt, evaluationNowMs, ttlMs) : 'UNAVAILABLE';
  let state = mapR9OverallToHealth(overall);
  if (isStale && state === 'HEALTHY') {
    state = 'DEGRADED';
  }
  return {
    rowId: 12,
    signalKey: 'dimo_r9_webhook',
    required: false,
    configured: dimoConfigured,
    sourceObservedAt: checkedAt,
    freshness,
    state,
    details: { overall, isStale },
  };
}

export function mapHighMobilityIngestionSignal(input: {
  result: IntegrationSignalResult<HighMobilityIngestionObservation>;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { result, evaluationNowMs } = input;
  if (!result.ok) {
    const error: IntegrationSignalError = result.error;
    if (error.code === 'BLOCKED_EXTERNAL') {
      return {
        rowId: 13,
        signalKey: 'high_mobility',
        required: false,
        configured: false,
        sourceObservedAt: null,
        freshness: 'UNAVAILABLE',
        state: 'NOT_APPLICABLE',
        details: { externalGate: 'BLOCKED_EXTERNAL', dependency: 'HM_ADMISSION', message: error.message },
      };
    }
    if (error.code === 'NOT_APPLICABLE') {
      return {
        rowId: 13,
        signalKey: 'high_mobility',
        required: false,
        configured: false,
        sourceObservedAt: null,
        freshness: 'UNAVAILABLE',
        state: 'NOT_APPLICABLE',
        details: { externalGate: 'NOT_APPLICABLE', message: error.message },
      };
    }
    return {
      rowId: 13,
      signalKey: 'high_mobility',
      required: false,
      configured: false,
      sourceObservedAt: null,
      freshness: 'UNAVAILABLE',
      state: 'UNKNOWN',
      details: { portError: error },
    };
  }

  const { lastReceivedAt, configured } = result.value;
  const observed = Boolean(lastReceivedAt);
  let state: OperationalHealthState = 'UNKNOWN';
  if (!configured) {
    state = 'NOT_CONFIGURED';
  } else if (!observed) {
    state = 'UNKNOWN';
  } else {
    const freshness = freshnessAt(
      lastReceivedAt,
      evaluationNowMs,
      MASTER_DASHBOARD_P6_PR4_SIGNAL_TTL_MS.highMobilityIngestion,
    );
    state = freshness === 'STALE' ? 'DEGRADED' : 'HEALTHY';
  }

  return {
    rowId: 13,
    signalKey: 'high_mobility',
    required: false,
    configured,
    sourceObservedAt: observed ? lastReceivedAt : null,
    freshness: observed
      ? freshnessAt(
          lastReceivedAt,
          evaluationNowMs,
          MASTER_DASHBOARD_P6_PR4_SIGNAL_TTL_MS.highMobilityIngestion,
        )
      : 'UNAVAILABLE',
    state,
  };
}

function mapResilienceTierStatus(
  status: 'ok' | 'stale' | 'failed' | 'unknown' | 'passed' | 'overdue',
): OperationalHealthState {
  switch (status) {
    case 'ok':
    case 'passed':
      return 'HEALTHY';
    case 'stale':
    case 'overdue':
      return 'DEGRADED';
    case 'failed':
      return 'CRITICAL';
    default:
      return 'UNKNOWN';
  }
}

export function mapNotificationsSignal(input: {
  summary: PlatformOpsAlertmanagerSummaryDto;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { summary, evaluationNowMs } = input;
  const observed = summary.available && summary.source === 'alertmanager';
  const freshness = freshnessAt(
    summary.generatedAt,
    evaluationNowMs,
    MASTER_DASHBOARD_P6_PR5_SIGNAL_TTL_MS.notifications,
  );

  let state: OperationalHealthState = 'UNKNOWN';
  if (!observed) {
    state = 'UNKNOWN';
  } else if (summary.firingCritical > 0) {
    state = 'CRITICAL';
  } else if (summary.firingWarning > 0 || summary.pending > 0) {
    state = 'DEGRADED';
  } else {
    state = 'HEALTHY';
  }

  return {
    rowId: 16,
    signalKey: 'notifications',
    required: false,
    configured: observed,
    sourceObservedAt: observed ? summary.generatedAt : null,
    freshness: observed ? freshness : 'UNAVAILABLE',
    state,
    details: {
      firingCritical: summary.firingCritical,
      firingWarning: summary.firingWarning,
      pending: summary.pending,
      silenced: summary.silenced,
      source: summary.source,
    },
  };
}

export function mapLocalBackupSignal(input: {
  resilience: ResilienceStatusDto;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { resilience, evaluationNowMs } = input;
  const configured = resilience.source !== 'none';
  const observedAt = resilience.postgres.lastSuccessAt;
  const observed = configured && Boolean(observedAt);
  const freshness = observed
    ? freshnessAt(
        observedAt,
        evaluationNowMs,
        MASTER_DASHBOARD_P6_PR5_SIGNAL_TTL_MS.localBackupOk,
      )
    : 'UNAVAILABLE';
  const state = configured ? mapResilienceTierStatus(resilience.postgres.status) : 'UNKNOWN';

  return {
    rowId: 17,
    signalKey: 'local_backup',
    required: true,
    configured,
    sourceObservedAt: observed ? observedAt : null,
    freshness: configured && observed ? freshness : 'UNAVAILABLE',
    state,
    details: {
      postgresBackupStatus: resilience.postgres.status,
      source: resilience.source,
      backupThresholdPolicy: masterDashboardResilienceBackupThresholdPolicy(),
    },
  };
}

export function mapOffsiteBackupSignal(input: {
  resilience: ResilienceStatusDto;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { resilience, evaluationNowMs } = input;
  const configured = resilience.source === 'json';
  const observedAt = resilience.offsite.lastSyncAt;
  const observed = configured && Boolean(observedAt);
  const freshness = observed
    ? freshnessAt(observedAt, evaluationNowMs, MASTER_DASHBOARD_P6_PR5_SIGNAL_TTL_MS.offsiteBackup)
    : 'UNAVAILABLE';
  let state: OperationalHealthState = 'UNKNOWN';
  if (configured && observed) {
    state = mapResilienceTierStatus(resilience.offsite.status);
  }

  return {
    rowId: 18,
    signalKey: 'offsite_backup',
    required: true,
    configured,
    sourceObservedAt: observed ? observedAt : null,
    freshness: observed ? freshness : 'UNAVAILABLE',
    state,
    details: {
      offsiteStatus: resilience.offsite.status,
      source: resilience.source,
    },
  };
}

export function mapRestoreValidationSignal(input: {
  resilience: ResilienceStatusDto;
  evaluationNowMs: number;
}): MasterDashboardOperationalSignalSnapshot {
  const { resilience, evaluationNowMs } = input;
  const configured = resilience.source === 'json';
  const observedAt = resilience.restoreValidation.lastRunAt;
  const observed = configured && Boolean(observedAt);
  const freshness = observed
    ? freshnessAt(
        observedAt,
        evaluationNowMs,
        MASTER_DASHBOARD_P6_PR5_SIGNAL_TTL_MS.restoreValidation,
      )
    : 'UNAVAILABLE';
  let state: OperationalHealthState = 'UNKNOWN';
  if (configured && observed) {
    state = mapResilienceTierStatus(resilience.restoreValidation.status);
  }

  return {
    rowId: 19,
    signalKey: 'restore_validation',
    required: true,
    configured,
    sourceObservedAt: observed ? observedAt : null,
    freshness: observed ? freshness : 'UNAVAILABLE',
    state,
    details: {
      restoreValidationStatus: resilience.restoreValidation.status,
      restoreOkDoesNotImplyOverallHealthy: true,
      source: resilience.source,
    },
  };
}

export const masterDashboardResilienceBackupThresholdPolicy = () => ({
  codeOkMaxAgeHours: 26,
  codeCriticalMinAgeHours: 72,
  alertRuleStaleHours: 48,
  alignmentDisposition: 'PAD-CON-003_OPEN' as const,
});