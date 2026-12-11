import { evaluatePlatformOperationalStatus } from '../../../synq/platform-operational-status';

describe('master-dashboard-monitoring-observation.p3 (P3-PR3 / PAD-DEC-011)', () => {
  const nowIso = '2026-12-11T12:00:00.000Z';
  const nowMs = Date.parse(nowIso);

  it('marks monitoring FRESH when live observation timestamp is provided with composition flag', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessScope: 'platform',
      readinessObservedAt: nowIso,
      readinessCollectedInComposition: true,
      queueMonitoring: {
        availability: 'observed',
        observedAt: nowIso,
        scope: 'platform',
      },
      queueCollectedInComposition: true,
      queueCriticalCount: 0,
      queueWarningCount: 0,
      monitoringSystemHealth: 'healthy',
      monitoringConfigured: true,
      monitoringObservedAt: nowIso,
      monitoringCollectedInComposition: true,
      nowMs,
    });
    expect(r.overall).toBe('healthy');
    const monSignals = r.signals.filter((s) => s.required === true && s.configured === true);
    expect(monSignals.some((s) => s.freshness === 'FRESH')).toBe(true);
  });

  it('does not treat historical window health as FRESH without observation time (F05)', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessScope: 'platform',
      readinessObservedAt: nowIso,
      readinessCollectedInComposition: true,
      queueMonitoring: {
        availability: 'observed',
        observedAt: nowIso,
        scope: 'platform',
      },
      queueCollectedInComposition: true,
      queueCriticalCount: 0,
      queueWarningCount: 0,
      monitoringSystemHealth: 'critical',
      monitoringConfigured: true,
      monitoringObservedAt: null,
      monitoringCollectedInComposition: false,
      nowMs,
    });
    expect(r.aggregate).not.toBe('CRITICAL');
    expect(r.overall).not.toBe('critical');
  });
});