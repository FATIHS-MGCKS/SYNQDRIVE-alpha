import {
  aggregateOperationalHealth,
  evaluatePlatformOperationalStatus,
  type OperationalHealthSignal,
} from './operational-status-contract';

describe('platform operational status regression (P2A-R1)', () => {
  it('F01 — stale CRITICAL does not establish current CRITICAL', () => {
    const signals: OperationalHealthSignal[] = [
      { state: 'CRITICAL', applicable: true, required: true, freshness: 'STALE' },
      { state: 'HEALTHY', applicable: true, required: true, freshness: 'FRESH' },
    ];
    expect(aggregateOperationalHealth(signals)).toBe('UNKNOWN');
  });

  it('F02 — HEALTHY requires explicit FRESH on required signals', () => {
    const signals: OperationalHealthSignal[] = [
      { state: 'HEALTHY', applicable: true, required: true, freshness: 'UNAVAILABLE' },
    ];
    expect(aggregateOperationalHealth(signals)).toBe('UNKNOWN');
  });

  it('F03 — optional configured fresh CRITICAL contributes', () => {
    const signals: OperationalHealthSignal[] = [
      { state: 'HEALTHY', applicable: true, required: true, freshness: 'FRESH' },
      {
        state: 'CRITICAL',
        applicable: true,
        required: false,
        configured: true,
        freshness: 'FRESH',
      },
      { state: 'UNKNOWN', applicable: true, required: true, freshness: 'UNAVAILABLE' },
    ];
    expect(aggregateOperationalHealth(signals)).toBe('CRITICAL');
  });

  it('F04 — workers_not_enabled keeps required coverage incomplete (not NOT_APPLICABLE)', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: new Date().toISOString(),
      queueMonitoring: { availability: 'workers_not_enabled' },
      sameEvaluationPass: true,
    });
    expect(r.overall).not.toBe('healthy');
    expect(r.signals.some((s) => s.required && s.state === 'UNKNOWN')).toBe(true);
  });

  it('F05 — monitoring without observation time is not fabricated FRESH', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: new Date().toISOString(),
      queueMonitoring: {
        availability: 'observed',
        observedAt: new Date().toISOString(),
        scope: 'platform',
      },
      monitoringSystemHealth: 'critical',
      monitoringConfigured: true,
      monitoringObservedAt: null,
      sameEvaluationPass: true,
    });
    const mon = r.signals.find((s) => s.state === 'CRITICAL' && s.required === false);
    expect(mon?.freshness).not.toBe('FRESH');
    expect(r.aggregate).not.toBe('CRITICAL');
  });

  it('F07 — no generic five-minute freshness gate (stale observedAt → non-healthy)', () => {
    const stale = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: stale,
      queueMonitoring: { availability: 'unavailable', observedAt: stale },
      sameEvaluationPass: false,
    });
    expect(r.overall).not.toBe('healthy');
  });

  it('F12 — unavailable queue with zero counts does not imply healthy aggregate', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: new Date().toISOString(),
      queueMonitoring: { availability: 'unavailable', observedAt: new Date().toISOString() },
      queueCriticalCount: 0,
      queueWarningCount: 0,
      sameEvaluationPass: true,
    });
    expect(r.overall).not.toBe('healthy');
  });

  it('F13 — readiness degraded maps to DEGRADED not CRITICAL', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'degraded',
      readinessObservedAt: new Date().toISOString(),
      queueMonitoring: {
        availability: 'observed',
        observedAt: new Date().toISOString(),
        scope: 'platform',
      },
      sameEvaluationPass: true,
    });
    expect(r.aggregate).toBe('DEGRADED');
    expect(r.overall).toBe('warning');
  });

  it('A — fresh DEGRADED with required UNKNOWN → DEGRADED aggregate', () => {
    const signals: OperationalHealthSignal[] = [
      { state: 'DEGRADED', applicable: true, required: true, freshness: 'FRESH' },
      { state: 'UNKNOWN', applicable: true, required: true, freshness: 'UNAVAILABLE' },
    ];
    expect(aggregateOperationalHealth(signals)).toBe('DEGRADED');
  });
});