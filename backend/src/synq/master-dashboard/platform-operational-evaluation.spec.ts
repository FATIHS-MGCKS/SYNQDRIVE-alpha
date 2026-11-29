import { evaluatePlatformOperationalStatus } from '../platform-operational-status/operational-status-contract';

describe('evaluatePlatformOperationalStatus (runtime)', () => {
  it('does not return healthy when queue monitoring is unavailable', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessCollectedInComposition: true,
      queueMonitoring: { availability: 'unavailable', observedAt: new Date().toISOString() },
      queueCollectedInComposition: true,
      queueCriticalCount: 0,
      queueWarningCount: 0,
      monitoringSystemHealth: 'healthy',
    });
    expect(r.overall).not.toBe('healthy');
    expect(r.aggregate).toBe('UNKNOWN');
  });

  it('returns healthy when queues observed with no issues on replica scope still unknown platform coverage', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessCollectedInComposition: true,
      queueMonitoring: {
        availability: 'observed',
        observedAt: new Date().toISOString(),
        scope: 'replica',
      },
      queueCollectedInComposition: true,
      monitoringConfigured: true,
      monitoringCollectedInComposition: true,
      monitoringSystemHealth: 'healthy',
      queueCriticalCount: 0,
      queueWarningCount: 0,
    });
    expect(r.overall).toBe('unknown');
  });

  it('returns unknown when readiness status missing', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: null,
      queueMonitoring: { availability: 'workers_not_enabled' },
    });
    expect(r.overall).toBe('unknown');
  });
});