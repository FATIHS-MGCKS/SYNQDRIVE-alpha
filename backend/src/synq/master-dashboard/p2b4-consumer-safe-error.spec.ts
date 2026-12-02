import { Logger } from '@nestjs/common';
import {
  OperationalDependencyAdmissionError,
} from './p2b3-dependency-admission';
import { OperationalDependencyDeadlineError } from './p2b3-caller-deadline-error';
import {
  assertConsumerPayloadHasNoForbiddenSubstrings,
  buildConsumerModuleErrorDetails,
  classifyDashboardDependencyFailure,
  containsForbiddenConsumerSubstring,
  createMasterDashboardCorrelationId,
  moduleErrorFromDependencyFailure,
  projectPlatformHealthForConsumer,
} from './p2b4-consumer-safe-error';

describe('P2B.4 consumer-safe error projection', () => {
  const CANARY =
    'postgresql://user:secret@127.0.0.1:5432/db ssh -L 3000 root@srv1374778.hstgr.cloud Bearer sk_live_xxx';

  it('SEC01 SEC08 — raw exception messages never reach legacy moduleErrors markers', () => {
    const marker = moduleErrorFromDependencyFailure(new Error(CANARY));
    expect(marker).toBe('dependency_unavailable');
    expect(marker).not.toContain('postgresql');
    expect(marker).not.toContain('secret');
  });

  it('SEC09 SEC10 — timeout and admission classifications preserved', () => {
    expect(
      classifyDashboardDependencyFailure(new OperationalDependencyDeadlineError('billing')).legacyMarker,
    ).toBe('timeout');
    expect(
      classifyDashboardDependencyFailure(new OperationalDependencyAdmissionError('billing')).legacyMarker,
    ).toBe('admission_unavailable');
  });

  it('SEC05 SEC06 — platform health consumer projection strips infra URLs and SSH', () => {
    const projected = projectPlatformHealthForConsumer({
      generatedAt: new Date().toISOString(),
      overallStatus: 'healthy',
      readiness: { status: 'ok', checks: { postgres: { status: 'ok', error: CANARY, details: { x: 1 } } } },
      monitoring: { errorRatePercent: 1, unhealthyWorkers: 0, recentFailures: [{ errorMessage: CANARY }] },
      observability: {
        metricsConfigured: true,
        grafanaUrl: 'http://127.0.0.1:3000',
        prometheusUrl: 'http://127.0.0.1:9090',
        grafanaAccessHint: CANARY,
      },
      queueMonitoring: {
        availability: 'partial',
        observedAt: new Date().toISOString(),
        scope: 'replica',
        reason: 'not_allowed_reason',
      },
      alerts: [
        {
          severity: 'warning',
          title: 'Poll failure: DIMO',
          summary: CANARY,
          firstSeen: new Date().toISOString(),
          lastSeen: new Date().toISOString(),
          unexpectedField: CANARY,
        },
      ],
      integrations: {
        dimo: {
          total: 1,
          connected: 1,
          disconnected: 0,
          tokenHealth: { developer: { status: 'VALID' }, vehicles: { tok: CANARY } },
        },
      },
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: new Date().toISOString(),
      },
    });
    const serialized = JSON.stringify(projected);
    assertConsumerPayloadHasNoForbiddenSubstrings(serialized);
    expect(serialized).not.toContain('grafanaUrl');
    expect(serialized).not.toContain('127.0.0.1');
    expect(serialized).not.toContain('unexpectedField');
    expect(serialized).not.toContain('vehicles');
    expect((projected.alerts as Array<{ summary: string }>)[0].summary).not.toContain('postgresql');
    expect((projected.queueMonitoring as { reason?: string }).reason).toBe('incomplete_expected_queue_coverage');
    expect((projected.readiness as { checks: Record<string, unknown> }).checks.postgres).toEqual({ status: 'ok' });
  });

  it('SEC11 — correlation continuity on moduleErrorDetails', () => {
    const correlationId = createMasterDashboardCorrelationId('billing-support-test-seed');
    const details = buildConsumerModuleErrorDetails(
      { billing: 'timeout', support: 'dependency_unavailable' },
      correlationId,
    );
    expect(details.billing?.correlationId).toBe(correlationId);
    expect(details.support?.correlationId).toBe(correlationId);
    expect(details.billing?.code).toBe('dependency_timeout');
  });

  it('SEC12 — server diagnostic logging omits raw canary values', () => {
    const logger = new Logger('p2b4-test');
    const lines: string[] = [];
    jest.spyOn(logger, 'warn').mockImplementation((msg) => {
      lines.push(String(msg));
    });
    const correlationId = createMasterDashboardCorrelationId('log-canary-seed');
    moduleErrorFromDependencyFailure(new Error(CANARY), {
      dependency: 'billing',
      correlationId,
      logger,
    });
    const joined = lines.join('\n');
    expect(joined).not.toContain('postgresql://');
    expect(joined).not.toContain(CANARY);
    expect(joined).toContain(correlationId);
    expect(joined).not.toMatch(/errorName/i);
  });

  it('SEC02 — forbidden substring detector catches stack traces', () => {
    const trace = 'Error: boom\n    at Object.<anonymous> (/app/src/foo.ts:12:34)';
    expect(containsForbiddenConsumerSubstring(trace)).toBe(true);
  });
});