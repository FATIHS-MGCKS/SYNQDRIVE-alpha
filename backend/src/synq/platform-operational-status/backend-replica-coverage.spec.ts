import {
  evaluateBackendReplicaCoverage,
  mergeReplicaCoverageWithOperationalCoverage,
} from './backend-replica-coverage';

describe('backend replica coverage (P3-COV / P3-SIG-05)', () => {
  const nowMs = Date.parse('2026-12-11T12:00:00.000Z');
  const observedAt = '2026-12-11T11:59:30.000Z';

  it('P3-COV-01: empty expected membership is never COMPLETE', () => {
    const r = evaluateBackendReplicaCoverage({
      expectedMembership: [],
      prometheusSamples: [],
      observedAtIso: observedAt,
      evaluationNowMs: nowMs,
      collectedInComposition: true,
    });
    expect(r.coverageComplete).toBe(false);
    expect(
      mergeReplicaCoverageWithOperationalCoverage('COMPLETE', r.coverageComplete, 0),
    ).toBe('INCOMPLETE');
  });

  it('flags missing expected targets as incomplete coverage', () => {
    const r = evaluateBackendReplicaCoverage({
      expectedMembership: [
        { instance: '127.0.0.1:3001', job: 'synqdrive-backend', replicaId: 'A' },
        { instance: '127.0.0.1:3002', job: 'synqdrive-backend', replicaId: 'B' },
      ],
      prometheusSamples: [{ instance: '127.0.0.1:3001', job: 'synqdrive-backend', up: 1 }],
      observedAtIso: observedAt,
      evaluationNowMs: nowMs,
      collectedInComposition: true,
    });
    expect(r.evidence.missingTargets).toHaveLength(1);
    expect(r.coverageComplete).toBe(false);
  });

  it('reports COMPLETE when all expected replicas are up and fresh', () => {
    const expected = [
      { instance: '127.0.0.1:3001', job: 'synqdrive-backend', replicaId: 'A' },
      { instance: '127.0.0.1:3002', job: 'synqdrive-backend', replicaId: 'B' },
    ];
    const r = evaluateBackendReplicaCoverage({
      expectedMembership: expected,
      prometheusSamples: expected.map((t) => ({ instance: t.instance, job: t.job, up: 1 })),
      observedAtIso: observedAt,
      evaluationNowMs: nowMs,
      collectedInComposition: true,
    });
    expect(r.coverageComplete).toBe(true);
    expect(r.signal.state).toBe('HEALTHY');
  });
});