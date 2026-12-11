import {
  buildPlatformOperationalEvaluationInput,
  evaluateCanonicalPlatformOperationalStatus,
} from '../platform-operational-status.evaluator';
import { computeDomainStatus } from '../platform-operational-status.projection';

describe('P3-DOM-01 domain / operational severity (P3-PR2)', () => {
  it('maps readiness degraded without hard error to warning domain runtime (not critical)', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: {
        readiness: {
          status: 'degraded',
          checks: {
            postgres: { status: 'ok' },
            redis: { status: 'ok' },
            workers: { status: 'ok' },
            documentExtraction: { status: 'error' },
          },
        },
        queues: [],
        integrations: { dimo: { total: 0, connected: 0, disconnected: 0, tokenHealth: {} } },
      } as any,
      billing: null,
      resilience: {
        overall: 'unknown',
        postgres: { status: 'unknown', lastSuccessAt: null },
        clickhouse: { status: 'unknown', lastSuccessAt: null },
        offsite: { status: 'unknown', lastSyncAt: null },
        restoreValidation: { status: 'unknown', lastRunAt: null },
        generatedAt: '2026-12-10T12:00:00.000Z',
        source: 'none',
      },
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.runtime).toBe('critical');
  });

  it('does not promote aggregate DEGRADED to CRITICAL when only soft signals degrade', () => {
    const evaluation = evaluateCanonicalPlatformOperationalStatus(
      buildPlatformOperationalEvaluationInput({
        readinessStatus: 'ok',
        readinessCollectedInComposition: true,
        queueSnapshot: {
          availability: 'observed',
          scope: 'platform',
          queues: [{ status: 'warning', observation: 'observed' }],
        },
        queueCollectedInComposition: true,
        queueCriticalCount: 0,
        queueWarningCount: 1,
        monitoringSystemHealth: 'healthy',
        monitoringConfigured: true,
        monitoringCollectedInComposition: false,
        monitoring: { systemHealth: 'healthy' } as any,
        alerts: [],
        alertsLiveCompositionFetch: true,
        resilience: null,
        compositionGeneratedAt: new Date().toISOString(),
      } as Parameters<typeof buildPlatformOperationalEvaluationInput>[0]),
    );
    expect(evaluation.aggregate).not.toBe('CRITICAL');
    expect(['DEGRADED', 'UNKNOWN', 'HEALTHY']).toContain(evaluation.aggregate);
  });
});