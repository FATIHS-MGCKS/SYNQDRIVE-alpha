import { ConfigService } from '@nestjs/config';
import { HealthService } from '@modules/health/health.service';
import { QueueMonitoringService } from '@modules/observability/queue-monitoring.service';
import { DimoAuthService } from '../dimo/dimo-auth.service';
import { MasterDashboardConnectivitySectionReader } from './master-dashboard-read-model/readers/master-dashboard-connectivity-section.reader';
import type { MasterDashboardIntegrationSignalPort } from './master-dashboard-read-model/ports/integration-signal.port';
import { getOperationalSignalRow } from '../../synq/platform-operational-status/operational-signal-row-registry';

const EVAL_AT = new Date('2026-12-15T12:00:00.000Z');

function buildReader(integrationSignals: MasterDashboardIntegrationSignalPort) {
  const healthService = {
    checkReadiness: jest.fn().mockResolvedValue({
      status: 'ok',
      checkedAt: '2026-12-15T11:59:50.000Z',
      checks: { postgres: { status: 'ok' }, redis: { status: 'ok' } },
    }),
  } as unknown as HealthService;
  const queueMonitoring = {
    getMonitoringSnapshot: jest.fn().mockResolvedValue({
      availability: 'observed',
      observedAt: '2026-12-15T11:59:40.000Z',
      scope: 'platform',
      queues: [],
    }),
  } as unknown as QueueMonitoringService;
  const dimoAuth = {
    getHealthSnapshot: jest.fn().mockReturnValue({
      developer: {
        status: 'VALID',
        lastAcquiredAt: '2026-12-15T11:50:00.000Z',
        expiresAt: null,
        ttlRemainingSeconds: 3600,
        totalFetches: 1,
        totalSuccesses: 1,
        totalFailures: 0,
        consecutiveFailures: 0,
        lastErrorAt: null,
        lastError: null,
        lastErrorHttpStatus: null,
        avgFetchDurationMs: null,
      },
    }),
  } as unknown as DimoAuthService;
  const config = {
    get: jest.fn((key: string) => {
      if (key === 'dimo.clientId') return 'client';
      if (key === 'dimo.privateKey') return 'pk';
      return undefined;
    }),
  } as unknown as ConfigService;

  return new MasterDashboardConnectivitySectionReader(
    healthService,
    queueMonitoring,
    dimoAuth,
    config,
    integrationSignals,
  );
}

describe('Master Dashboard P6-PR4 HM/DIMO integration signals', () => {
  it('P6-HM-01: connectivity reader consumes integration port only (no HM module services)', async () => {
    const integrationSignals: MasterDashboardIntegrationSignalPort = {
      getDimoPollingObservation: jest
        .fn()
        .mockResolvedValue({ ok: true, value: { observedAt: '2026-12-15T11:55:00.000Z' } }),
      getDimoR9WebhookObservation: jest
        .fn()
        .mockResolvedValue({ ok: true, value: { checkedAt: '2026-12-15T11:59:55.000Z', overall: 'HEALTHY', isStale: false } }),
      getHighMobilityIngestionObservation: jest
        .fn()
        .mockResolvedValue({ ok: false, error: { code: 'BLOCKED_EXTERNAL', message: 'gate' } }),
    };
    const reader = buildReader(integrationSignals);
    const section = await reader.readTechnicalConnectivitySection({ evaluationNow: EVAL_AT });
    expect(integrationSignals.getDimoPollingObservation).toHaveBeenCalled();
    expect(integrationSignals.getDimoR9WebhookObservation).toHaveBeenCalled();
    expect(integrationSignals.getHighMobilityIngestionObservation).toHaveBeenCalled();
    expect(section.signals.map((s) => s.rowId)).toEqual(
      expect.arrayContaining([1, 2, 3, 6, 10, 11, 12, 13]),
    );
  });

  it('P6-HM-02 / P3-SIG-13: HM gate closed yields BLOCKED_EXTERNAL presentation on row 13', async () => {
    const reader = buildReader({
      getDimoPollingObservation: jest.fn().mockResolvedValue({ ok: true, value: { observedAt: null } }),
      getDimoR9WebhookObservation: jest
        .fn()
        .mockResolvedValue({ ok: true, value: { checkedAt: null, overall: 'UNKNOWN', isStale: false } }),
      getHighMobilityIngestionObservation: jest.fn().mockResolvedValue({
        ok: false,
        error: { code: 'BLOCKED_EXTERNAL', message: 'HM dashboard signal gate closed (HM_ADMISSION)' },
      }),
    });
    const section = await reader.readTechnicalConnectivitySection({ evaluationNow: EVAL_AT });
    const hm = section.signals.find((s) => s.rowId === 13);
    expect(hm?.signalKey).toBe('high_mobility');
    expect(hm?.details).toMatchObject({ externalGate: 'BLOCKED_EXTERNAL', dependency: 'HM_ADMISSION' });
    expect(getOperationalSignalRow(13)?.primaryAcceptanceIds).toEqual(
      expect.arrayContaining(['P6-HM-02']),
    );
  });

  it('P3-SIG-11 / P3-SIG-12: DIMO polling and R9 webhook rows map observation timestamps', async () => {
    const reader = buildReader({
      getDimoPollingObservation: jest
        .fn()
        .mockResolvedValue({ ok: true, value: { observedAt: '2026-12-15T11:58:00.000Z' } }),
      getDimoR9WebhookObservation: jest
        .fn()
        .mockResolvedValue({
          ok: true,
          value: { checkedAt: '2026-12-15T11:59:58.000Z', overall: 'HEALTHY', isStale: false },
        }),
      getHighMobilityIngestionObservation: jest
        .fn()
        .mockResolvedValue({ ok: false, error: { code: 'BLOCKED_EXTERNAL', message: 'gate' } }),
    });
    const section = await reader.readTechnicalConnectivitySection({ evaluationNow: EVAL_AT });
    const polling = section.signals.find((s) => s.rowId === 11);
    const r9 = section.signals.find((s) => s.rowId === 12);
    expect(polling?.sourceObservedAt).toBe('2026-12-15T11:58:00.000Z');
    expect(polling?.freshness).toBe('FRESH');
    expect(r9?.sourceObservedAt).toBe('2026-12-15T11:59:58.000Z');
    expect(r9?.state).toBe('HEALTHY');
  });
});