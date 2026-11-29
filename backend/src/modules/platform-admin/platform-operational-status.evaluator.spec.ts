import {
  buildPlatformOperationalEvaluationInput,
  evaluateCanonicalPlatformOperationalStatus,
} from './platform-operational-status.evaluator';

describe('platform-operational-status.evaluator (integration-shaped)', () => {
  it('S01 — canonical evaluator returns non-healthy without queue observation', () => {
    const input = buildPlatformOperationalEvaluationInput({
      readinessStatus: 'ok',
      readinessObservedAt: null,
      queueSnapshot: { availability: 'unavailable', observedAt: new Date().toISOString(), scope: 'replica' },
      queueCriticalCount: 0,
      queueWarningCount: 0,
      monitoringSystemHealth: 'healthy',
      monitoringObservedAt: null,
      monitoringConfigured: true,
      alerts: [],
      compositionGeneratedAt: new Date().toISOString(),
      sameEvaluationPass: true,
    });
    const evaluation = evaluateCanonicalPlatformOperationalStatus(input);
    expect(evaluation.overall).not.toBe('healthy');
  });

  it('FIX04 — does not substitute composition time for readinessObservedAt', () => {
    const composed = '2026-11-29T12:00:00.000Z';
    const input = buildPlatformOperationalEvaluationInput({
      readinessStatus: 'ok',
      readinessObservedAt: null,
      queueSnapshot: null,
      queueCriticalCount: 0,
      queueWarningCount: 0,
      compositionGeneratedAt: composed,
      sameEvaluationPass: false,
    });
    expect(input.readinessObservedAt).toBeNull();
    expect(input.nowMs).toBe(Date.parse(composed));
  });

  it('FIX04 — derives alertsObservedAt from critical alert lastSeen only', () => {
    const input = buildPlatformOperationalEvaluationInput({
      readinessStatus: 'ok',
      queueSnapshot: null,
      queueCriticalCount: 0,
      queueWarningCount: 0,
      alerts: [
        { severity: 'critical', lastSeen: '2026-11-29T10:00:00.000Z' },
        { severity: 'critical', lastSeen: '2026-11-29T11:00:00.000Z' },
      ],
      compositionGeneratedAt: '2026-11-29T12:00:00.000Z',
      sameEvaluationPass: false,
    });
    expect(input.alertsObservedAt).toBe('2026-11-29T11:00:00.000Z');
    expect(input.activeCriticalAlerts).toBe(2);
  });
});