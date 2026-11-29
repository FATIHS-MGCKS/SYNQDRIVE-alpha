import {
  buildPlatformOperationalEvaluationInput,
  evaluateCanonicalPlatformOperationalStatus,
} from './platform-operational-status.evaluator';

describe('platform-operational-status.evaluator (integration-shaped)', () => {
  it('S01 — canonical evaluator returns non-healthy without queue observation', () => {
    const input = buildPlatformOperationalEvaluationInput({
      readinessStatus: 'ok',
      readinessObservedAt: new Date().toISOString(),
      queueSnapshot: { availability: 'unavailable', observedAt: new Date().toISOString(), scope: 'replica' },
      queueCriticalCount: 0,
      queueWarningCount: 0,
      monitoring: { systemHealth: 'healthy', generatedAt: new Date().toISOString() },
      alerts: [],
      resilience: null,
      compositionGeneratedAt: new Date().toISOString(),
      sameEvaluationPass: true,
    });
    const evaluation = evaluateCanonicalPlatformOperationalStatus(input);
    expect(evaluation.overall).not.toBe('healthy');
  });
});