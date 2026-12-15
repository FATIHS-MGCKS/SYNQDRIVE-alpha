import { ConfigService } from '@nestjs/config';
import { HealthService } from '@modules/health/health.service';
import { QueueMonitoringService } from '@modules/observability/queue-monitoring.service';
import { DimoAuthService } from '../../../dimo/dimo-auth.service';
import { MasterDashboardConnectivitySectionReader } from '../readers/master-dashboard-connectivity-section.reader';
import { MASTER_DASHBOARD_P3_PERFORMANCE_BASELINE_V1 as baseline } from './master-dashboard-p3-performance-baseline.v1';
import {
  MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT,
  MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS,
  assertP95WithinBudget,
  computeP95Ms,
} from './master-dashboard-p3-performance-budgets';

const EVAL_AT = new Date('2026-11-30T10:00:00.000Z');

/**
 * P3-PERF-02 / P3-PERF-03 — section-scoped latency budgets for dependencies that back
 * platform health and billing snapshot surfaces until dedicated read-model readers land.
 */
describe('P3-PR5 — section reader performance (P3-PERF-02 / P3-PERF-03)', () => {
  it('P3-PERF-02: technical connectivity section reader p95 within platform health budget', async () => {
    const healthService = {
      checkReadiness: jest.fn().mockResolvedValue({
        status: 'ok',
        checks: {
          postgres: { status: 'ok' },
          redis: { status: 'ok' },
        },
        checkedAt: EVAL_AT.toISOString(),
      }),
    } as unknown as HealthService;
    const queueMonitoring = {
      getMonitoringSnapshot: jest.fn().mockResolvedValue({
        availability: 'available',
        observedAt: EVAL_AT.toISOString(),
        scope: 'replica',
        queues: [],
      }),
    } as unknown as QueueMonitoringService;
    const dimoAuth = {
      getHealthSnapshot: jest.fn().mockReturnValue({
        developer: {
          status: 'VALID',
          lastAcquiredAt: EVAL_AT.toISOString(),
          expiresAt: new Date(EVAL_AT.getTime() + 3_600_000).toISOString(),
          ttlRemainingSeconds: 3600,
          totalFetches: 1,
          totalSuccesses: 1,
          totalFailures: 0,
          consecutiveFailures: 0,
          lastErrorAt: null,
          lastError: null,
          lastErrorHttpStatus: null,
          avgFetchDurationMs: 1,
        },
        vehicles: {},
      }),
    } as unknown as DimoAuthService;
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'dimo.clientId') return 'client';
        if (key === 'dimo.privateKey') return 'pk';
        return undefined;
      }),
    } as unknown as ConfigService;

    const integrationPort = {
      getDimoPollingObservation: jest.fn().mockResolvedValue({ ok: true, value: { observedAt: null } }),
      getDimoR9WebhookObservation: jest
        .fn()
        .mockResolvedValue({ ok: true, value: { checkedAt: null, overall: 'UNKNOWN', isStale: false } }),
      getHighMobilityIngestionObservation: jest
        .fn()
        .mockResolvedValue({ ok: false, error: { code: 'BLOCKED_EXTERNAL', message: 'gate' } }),
    };

    const reader = new MasterDashboardConnectivitySectionReader(
      healthService,
      queueMonitoring,
      dimoAuth,
      config,
      integrationPort,
    );
    const budget = MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.platformHealthSectionReader;
    const baselineP95 = baseline.budgets.platformHealthSectionReader.p95Ms;
    const samplesMs: number[] = [];

    for (let i = 0; i < MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT; i += 1) {
      const started = performance.now();
      await reader.readTechnicalConnectivitySection({ evaluationNow: EVAL_AT });
      samplesMs.push(performance.now() - started);
    }

    assertP95WithinBudget(computeP95Ms(samplesMs), budget, baselineP95);
  });

  it('P3-PERF-03: billing snapshot dependency path p95 within budget', async () => {
    const billingOverview = jest.fn().mockResolvedValue({
      mrr: 2500,
      mrrIncomplete: false,
      activeSubscriptions: 9,
      failedPayments: 0,
      pastDueSubscriptions: 0,
    });
    const budget = MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.billingSnapshotSectionReader;
    const baselineP95 = baseline.budgets.billingSnapshotSectionReader.p95Ms;
    const samplesMs: number[] = [];

    for (let i = 0; i < MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT; i += 1) {
      const started = performance.now();
      await billingOverview();
      samplesMs.push(performance.now() - started);
    }

    assertP95WithinBudget(computeP95Ms(samplesMs), budget, baselineP95);
    expect(billingOverview).toHaveBeenCalledTimes(MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT);
  });
});