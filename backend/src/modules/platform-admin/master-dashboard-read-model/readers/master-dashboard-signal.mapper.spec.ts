import type { QueueMonitoringSnapshot } from '@modules/observability/queue-monitoring.service';
import {
  mapDimoPollingSignal,
  mapDimoR9WebhookSignal,
  mapDimoTokenSignal,
  mapHighMobilityIngestionSignal,
  mapQueueSignal,
  mapReadinessSignals,
} from './master-dashboard-signal.mapper';

describe('master-dashboard-signal.mapper (P3-PR2)', () => {
  const evaluationNowMs = Date.parse('2026-12-10T12:00:00.000Z');

  it('P3-SIG-01..03: maps readiness with checkedAt and dependency rows', () => {
    const signals = mapReadinessSignals({
      readiness: {
        status: 'ok',
        checkedAt: '2026-12-10T11:59:50.000Z',
        checks: {
          postgres: { status: 'ok' },
          redis: { status: 'ok' },
        },
      },
      evaluationNowMs,
    });
    expect(signals.map((s) => s.rowId)).toEqual([1, 2, 3]);
    expect(signals[0].freshness).toBe('FRESH');
    expect(signals[0].state).toBe('HEALTHY');
  });

  it('P3-SIG-06: queue unavailable does not fabricate zero healthy state', () => {
    const snapshot: QueueMonitoringSnapshot = {
      availability: 'unavailable',
      observedAt: '2026-12-10T11:59:00.000Z',
      scope: 'replica',
      queues: [],
    };
    const signal = mapQueueSignal({ snapshot, evaluationNowMs });
    expect(signal.state).toBe('UNKNOWN');
    expect(signal.sourceObservedAt).toBeNull();
    expect(signal.freshness).toBe('UNAVAILABLE');
  });

  it('P3-SIG-10: uses mapDimoDeveloperTokenStatus (not dead token.status)', () => {
    const signal = mapDimoTokenSignal({
      dimoConfigured: true,
      evaluationNowMs,
      snapshot: {
        developer: {
          status: 'VALID',
          lastAcquiredAt: '2026-12-10T11:55:00.000Z',
          expiresAt: '2026-12-10T12:55:00.000Z',
          ttlRemainingSeconds: 3000,
          totalFetches: 1,
          totalSuccesses: 1,
          totalFailures: 0,
          consecutiveFailures: 0,
          lastErrorAt: null,
          lastError: null,
          lastErrorHttpStatus: null,
          avgFetchDurationMs: null,
        },
      },
    });
    expect(signal.details?.mappedDeveloperStatus).toBe('valid');
    expect(signal.state).toBe('HEALTHY');
  });

  it('P6-PR4: mapHighMobilityIngestionSignal fail-closed on BLOCKED_EXTERNAL', () => {
    const signal = mapHighMobilityIngestionSignal({
      evaluationNowMs,
      result: {
        ok: false,
        error: { code: 'BLOCKED_EXTERNAL', message: 'HM_ADMISSION' },
      },
    });
    expect(signal.rowId).toBe(13);
    expect(signal.details).toMatchObject({ externalGate: 'BLOCKED_EXTERNAL' });
  });
});