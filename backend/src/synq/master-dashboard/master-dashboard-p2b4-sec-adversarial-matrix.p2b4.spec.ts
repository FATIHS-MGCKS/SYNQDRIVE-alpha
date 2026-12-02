import {
  assertConsumerPayloadHasNoForbiddenSubstrings,
  buildConsumerModuleErrorDetails,
  classifyDashboardDependencyFailure,
  createMasterDashboardCorrelationId,
  moduleErrorFromDependencyFailure,
  projectPlatformHealthForConsumer,
} from './p2b4-consumer-safe-error';
import { OperationalDependencyDeadlineError } from './p2b3-caller-deadline-error';
import { OperationalDependencyAdmissionError } from './p2b3-dependency-admission';

describe('P2B.4 SEC adversarial matrix (independent canaries)', () => {
  const cases: Array<{ id: string; run: () => void }> = [
    {
      id: 'SEC01',
      run: () => {
        expect(moduleErrorFromDependencyFailure(new Error('postgresql://x'))).toBe('dependency_unavailable');
      },
    },
    {
      id: 'SEC02',
      run: () => {
        expect(() => assertConsumerPayloadHasNoForbiddenSubstrings('at Foo (/x.ts:1:1)')).toThrow();
      },
    },
    {
      id: 'SEC03',
      run: () => {
        const marker = moduleErrorFromDependencyFailure({ name: 'BearerLeak', message: 'sk_live' });
        expect(marker).toBe('dependency_unavailable');
      },
    },
    {
      id: 'SEC04',
      run: () => {
        const projected = projectPlatformHealthForConsumer({
          generatedAt: new Date().toISOString(),
          overallStatus: 'healthy',
          observability: { metricsConfigured: false, grafanaUrl: 'ssh root@srv1374778.hstgr.cloud' },
        });
        expect(JSON.stringify(projected)).not.toContain('srv1374778');
      },
    },
    {
      id: 'SEC05',
      run: () => {
        const projected = projectPlatformHealthForConsumer({
          generatedAt: new Date().toISOString(),
          overallStatus: 'healthy',
          queueMonitoring: {
            availability: 'unavailable',
            observedAt: new Date().toISOString(),
            scope: 'replica',
            reason: 'DROP TABLE users',
          },
        });
        expect((projected.queueMonitoring as { reason: string }).reason).toBe('incomplete_expected_queue_coverage');
      },
    },
    {
      id: 'SEC06',
      run: () => {
        const projected = projectPlatformHealthForConsumer({
          generatedAt: new Date().toISOString(),
          overallStatus: 'healthy',
          alerts: [{ severity: 'critical', title: 'x', summary: '127.0.0.1:22', firstSeen: new Date().toISOString(), lastSeen: new Date().toISOString() }],
        });
        expect((projected.alerts as Array<{ summary: string }>)[0].summary).not.toContain('127.0.0.1');
      },
    },
    {
      id: 'SEC07',
      run: () => {
        expect(classifyDashboardDependencyFailure(new Error('x')).code).toBe('dependency_unavailable');
      },
    },
    {
      id: 'SEC08',
      run: () => {
        const err = Object.assign(new Error('nested'), { cause: { secret: 'y' } });
        expect(moduleErrorFromDependencyFailure(err)).toBe('dependency_unavailable');
      },
    },
    {
      id: 'SEC09',
      run: () => {
        expect(classifyDashboardDependencyFailure(new OperationalDependencyDeadlineError('billing')).code).toBe(
          'dependency_timeout',
        );
      },
    },
    {
      id: 'SEC10',
      run: () => {
        expect(
          classifyDashboardDependencyFailure(new OperationalDependencyAdmissionError('billing')).code,
        ).toBe('dependency_admission_unavailable');
      },
    },
    {
      id: 'SEC11',
      run: () => {
        const correlationId = createMasterDashboardCorrelationId('sec11');
        const details = buildConsumerModuleErrorDetails({ billing: 'timeout' }, correlationId);
        expect(details.billing?.correlationId).toBe(correlationId);
      },
    },
    {
      id: 'SEC12',
      run: () => {
        expect(() => buildConsumerModuleErrorDetails({ billing: 'timeout' }, 'not-a-valid-id')).toThrow();
      },
    },
    {
      id: 'SEC13',
      run: () => {
        expect(() =>
          moduleErrorFromDependencyFailure(new Error('x'), {
            dependency: 'not_a_real_dependency',
            correlationId: createMasterDashboardCorrelationId('sec13'),
            logger: { warn: () => undefined } as never,
          }),
        ).toThrow();
      },
    },
    {
      id: 'SEC14',
      run: () => {
        const projected = projectPlatformHealthForConsumer({
          generatedAt: new Date().toISOString(),
          overallStatus: 'healthy',
          monitoring: { malicious: 'ssh root@x', errorRatePercent: 2 },
        });
        expect(JSON.stringify(projected)).not.toContain('ssh root');
        expect((projected.monitoring as { errorRatePercent: number }).errorRatePercent).toBe(2);
      },
    },
    {
      id: 'SEC15',
      run: () => {
        const id = createMasterDashboardCorrelationId();
        expect(id).toMatch(/^[a-f0-9]{16}$/);
      },
    },
    {
      id: 'SEC16',
      run: () => {
        const details = buildConsumerModuleErrorDetails(
          { billing: 'timeout', unknownDep: 'timeout' } as Record<string, string>,
          createMasterDashboardCorrelationId('sec16'),
        );
        expect(Object.keys(details)).toEqual(['billing']);
      },
    },
    {
      id: 'SEC17',
      run: () => {
        const abort = Object.assign(new Error('x'), { name: 'AbortError' });
        expect(classifyDashboardDependencyFailure(abort).code).toBe('dependency_cancelled');
      },
    },
    {
      id: 'SEC18',
      run: () => {
        const serialized = JSON.stringify(
          projectPlatformHealthForConsumer({
            generatedAt: new Date().toISOString(),
            overallStatus: 'healthy',
            statusEvaluation: {
              aggregate: 'HEALTHY',
              overall: 'healthy',
              coverage: 'COMPLETE',
              evaluatedAt: new Date().toISOString(),
              extra: 'secret password',
            },
          }),
        );
        expect(serialized).not.toContain('password');
      },
    },
    {
      id: 'SEC19',
      run: () => {
        expect(moduleErrorFromDependencyFailure('opaque-string')).toBe('dependency_unavailable');
      },
    },
    {
      id: 'SEC20',
      run: () => {
        const serialized = JSON.stringify(
          projectPlatformHealthForConsumer({
            generatedAt: new Date().toISOString(),
            overallStatus: 'healthy',
            integrations: {
              dimo: {
                total: 1,
                connected: 0,
                disconnected: 1,
                tokenHealth: { developer: { status: 'VALID', privateKey: 'pem' } },
              },
            },
          }),
        );
        assertConsumerPayloadHasNoForbiddenSubstrings(serialized);
        expect(serialized).not.toContain('privateKey');
        expect(serialized).not.toContain('pem');
      },
    },
  ];

  it.each(cases.map((c) => [c.id, c]))('%s', (_id, entry) => {
    entry.run();
  });
});