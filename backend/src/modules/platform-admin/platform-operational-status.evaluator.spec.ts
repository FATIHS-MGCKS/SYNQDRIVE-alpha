import {
  buildPlatformOperationalEvaluationInput,
  evaluateCanonicalPlatformOperationalStatus,
} from './platform-operational-status.evaluator';
import { buildDashboardIncidents, computeDomainStatus } from './platform-operational-status.projection';

describe('platform-operational-status service-path', () => {
  it('S01 — composition pass with live alerts can establish fresh critical', () => {
    const input = buildPlatformOperationalEvaluationInput({
      readinessStatus: 'ok',
      readinessCollectedInComposition: true,
      queueSnapshot: {
        availability: 'observed',
        observedAt: new Date().toISOString(),
        scope: 'platform' as const,
      },
      queueCollectedInComposition: true,
      queueCriticalCount: 0,
      queueWarningCount: 0,
      monitoringSystemHealth: 'healthy',
      monitoringConfigured: true,
      monitoringCollectedInComposition: true,
      alerts: [{ severity: 'critical', lastSeen: new Date().toISOString() }],
      alertsLiveCompositionFetch: true,
      compositionGeneratedAt: new Date().toISOString(),
    });
    const evaluation = evaluateCanonicalPlatformOperationalStatus(input);
    expect(evaluation.aggregate).toBe('CRITICAL');
  });

  it('monitoring signal is required when configured', () => {
    const input = buildPlatformOperationalEvaluationInput({
      readinessStatus: 'ok',
      readinessCollectedInComposition: true,
      queueSnapshot: {
        availability: 'observed',
        observedAt: new Date().toISOString(),
        scope: 'platform' as const,
      },
      queueCollectedInComposition: true,
      queueCriticalCount: 0,
      queueWarningCount: 0,
      monitoringSystemHealth: 'healthy',
      monitoringConfigured: true,
      monitoringCollectedInComposition: true,
      alerts: [],
      alertsLiveCompositionFetch: true,
      compositionGeneratedAt: new Date().toISOString(),
    });
    const evaluation = evaluateCanonicalPlatformOperationalStatus(input);
    const mon = evaluation.signals.find((s) => s.required === true && s.configured === true && s.state === 'HEALTHY');
    expect(mon).toBeDefined();
  });

  it('projection path builds incidents without observed queue fabricating worker critical', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'unavailable' },
        queues: [{ queue: 'x', status: 'critical', failed: 99, observation: 'unavailable' }],
        alerts: [],
      } as any,
      billing: null,
      resilience: {
        generatedAt: new Date().toISOString(),
        overall: 'unknown',
        postgres: { lastSuccessAt: null, status: 'unknown' },
        clickhouse: { lastSuccessAt: null, status: 'unknown' },
        offsite: { lastSyncAt: null, status: 'unknown' },
        restoreValidation: { lastRunAt: null, status: 'unknown' },
        source: 'none',
      },
      supportCriticalOpen: 0,
      evaluatedAt: new Date().toISOString(),
    });
    expect(incidents.some((i) => i.affectedComponent === 'Workers')).toBe(false);
  });

  it('computeDomainStatus remains available from projection module', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: { readiness: { status: 'ok', checks: {} }, queues: [], monitoring: {} } as any,
      billing: null,
      resilience: {
        generatedAt: new Date().toISOString(),
        overall: 'unknown',
        postgres: { lastSuccessAt: null, status: 'unknown' },
        clickhouse: { lastSuccessAt: null, status: 'unknown' },
        offsite: { lastSyncAt: null, status: 'unknown' },
        restoreValidation: { lastRunAt: null, status: 'unknown' },
        source: 'none',
      },
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.runtime).toBe('ok');
  });
});