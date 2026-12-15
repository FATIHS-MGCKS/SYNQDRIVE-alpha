import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';
import { join } from 'path';
import { QueueMonitoringService } from '@modules/observability/queue-monitoring.service';
import {
  QUEUE_MONITORING_DELAYED_CRITICAL_ABOVE,
  QUEUE_MONITORING_DELAYED_WARNING_ABOVE,
  QUEUE_MONITORING_WAITING_WARNING_ABOVE,
} from '@modules/observability/queue-monitoring-thresholds';
import { RuntimeStatusRegistry } from '@modules/observability/runtime-status.registry';
import { MasterDashboardProcessingSectionReader } from './master-dashboard-read-model/processing/master-dashboard-processing-section.reader';
import {
  deriveWorkerRuntimeState,
  masterDashboardProcessingThresholdPolicy,
} from './master-dashboard-read-model/processing/master-dashboard-processing-section.mapper';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';
import { masterDashboardActionCenterReaderMock } from './testing/master-dashboard-action-center-reader.mock';

const repoRoot = join(process.cwd(), '..');
const EVAL_AT = new Date('2026-12-15T12:00:00.000Z');

function readJson(relativeFromRepoRoot: string): unknown {
  return JSON.parse(readFileSync(join(repoRoot, relativeFromRepoRoot), 'utf8')) as unknown;
}

describe('Master Dashboard P6-PR3 queue & worker intelligence', () => {
  const processingSchema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/processing.schema.json',
  );
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateProcessing = ajv.compile(processingSchema as object);

  afterEach(() => {
    RuntimeStatusRegistry.setWorkersEnabled(false);
  });

  it('P6-QUE-02 / PAD-CON-004: threshold policy matches queue-monitoring constants (50/10/100)', () => {
    expect(masterDashboardProcessingThresholdPolicy()).toEqual({
      delayedCriticalAbove: QUEUE_MONITORING_DELAYED_CRITICAL_ABOVE,
      delayedWarningAbove: QUEUE_MONITORING_DELAYED_WARNING_ABOVE,
      waitingWarningAbove: QUEUE_MONITORING_WAITING_WARNING_ABOVE,
    });
    expect(QUEUE_MONITORING_DELAYED_CRITICAL_ABOVE).toBe(50);
    expect(QUEUE_MONITORING_DELAYED_WARNING_ABOVE).toBe(10);
    expect(QUEUE_MONITORING_WAITING_WARNING_ABOVE).toBe(100);
  });

  it('P6-QUE-01: worker runtime state is not inferred from queue criticality alone', () => {
    const workersEnabled = true;
    const deepQueues = {
      availability: 'observed' as const,
      observedAt: EVAL_AT.toISOString(),
      scope: 'replica' as const,
      queues: [
        {
          queue: 'telemetry',
          waiting: 0,
          active: 0,
          delayed: 99,
          failed: 0,
          completed: 0,
          paused: 0,
          status: 'critical' as const,
          observation: 'observed' as const,
        },
      ],
    };
    expect(
      deriveWorkerRuntimeState({ workersEnabled, snapshot: deepQueues }),
    ).toBe('HEALTHY');

    const partial = {
      ...deepQueues,
      availability: 'partial' as const,
    };
    expect(deriveWorkerRuntimeState({ workersEnabled, snapshot: partial })).toBe('DEGRADED');

    const unavailable = {
      ...deepQueues,
      availability: 'unavailable' as const,
    };
    expect(deriveWorkerRuntimeState({ workersEnabled, snapshot: unavailable })).toBe('UNKNOWN');

    expect(
      deriveWorkerRuntimeState({
        workersEnabled: false,
        snapshot: deepQueues,
      }),
    ).toBe('NOT_APPLICABLE');
  });

  it('P6-QUE-01: processing reader maps QueueMonitoringService snapshot to contract v1.0.0', async () => {
    const fixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/processing.section.v1.json',
    );
    const queueMonitoring = {
      getMonitoringSnapshot: jest.fn().mockResolvedValue({
        availability: 'observed',
        observedAt: EVAL_AT.toISOString(),
        scope: 'replica',
        queues: (fixture as { queues: unknown[] }).queues.map((row: any) => ({
          queue: row.queue,
          waiting: row.waiting,
          active: row.active,
          delayed: row.delayed,
          failed: row.failed,
          completed: row.completed,
          paused: row.paused,
          status: row.status,
          observation: row.observation,
        })),
      }),
    } as unknown as QueueMonitoringService;

    RuntimeStatusRegistry.setWorkersEnabled(true);
    const reader = new MasterDashboardProcessingSectionReader(queueMonitoring);
    const payload = await reader.readProcessingSection({ evaluationNow: EVAL_AT });
    const ok = validateProcessing(payload);
    if (!ok) {
      throw new Error(ajv.errorsText(validateProcessing.errors));
    }
    expect(payload.contractVersion).toBe('1.0.0');
    expect(payload.workerRuntime.state).toBe('HEALTHY');
    expect(payload.summary.aggregateQueueAttention).toBe('critical');
    expect(payload.summary.criticalQueueCount).toBe(1);
  });

  it('P6-QUE-01: composer exposes processing section READY in envelope', async () => {
    const processingFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/processing.section.v1.json',
    );
    const processingReader = {
      readProcessingSection: jest.fn().mockResolvedValue(processingFixture),
    };
    const reader = { readTechnicalConnectivitySection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0', signals: [] }) };
    const executiveReader = { readExecutiveSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0', kpis: {} }) };
    const organizationsReader = { readOrganizationsSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0' }) };
    const identitiesReader = { readIdentitiesSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0' }) };
    const fleetReader = { readFleetSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0' }) };
    const financialReader = {
      readBillingSnapshotSection: jest.fn().mockResolvedValue({ availability: 'BLOCKED_EXTERNAL', payload: null }),
    };

    const composer = new MasterDashboardReadModelComposer(
      reader as any,
      executiveReader as any,
      organizationsReader as any,
      identitiesReader as any,
      fleetReader as any,
      financialReader as any,
      masterDashboardActionCenterReaderMock() as any,
      processingReader as any,
      { readResilienceSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0', signals: [] }) } as any,
    );

    const envelope = await composer.composeEnvelope({
      correlationId: 'p6-que-01-envelope',
      now: EVAL_AT,
    });
    expect(envelope.sections.processing?.availability).toBe('READY');
    expect(validateProcessing(envelope.sections.processing?.payload)).toBe(true);
  });
});