import { Logger } from '@nestjs/common';
import {
  OperationalDependencyAdmissionError,
  P2B3_ADMISSION_BUSY_MARKER,
} from './p2b3-dependency-admission';
import { OperationalDependencyDeadlineError, P2B3_CALLER_DEADLINE_MARKER } from './p2b3-caller-deadline-error';
import {
  assertConsumerPayloadHasNoForbiddenSubstrings,
  buildConsumerModuleErrorDetails,
  classifyDashboardDependencyFailure,
  containsForbiddenConsumerSubstring,
  createMasterDashboardCorrelationId,
  moduleErrorFromDependencyFailure,
  platformHealthSnapshotForIncidentComposition,
  logSanitizedConsumerDiagnostic,
  projectConsumerPlatformOpsAlertGroup,
  projectPlatformHealthForConsumer,
} from './p2b4-consumer-safe-error';

describe('P2B.4 consumer-safe error projection', () => {
  const CANARY =
    'postgresql://user:secret@127.0.0.1:5432/db ssh -L 3000 root@srv1374778.hstgr.cloud Bearer sk_live_xxx';

  const EVAL_AT = '2026-11-30T10:00:00.000Z';

  const rawHealth = (overrides: Record<string, unknown> = {}) => ({
    generatedAt: EVAL_AT,
    overallStatus: 'healthy',
    readiness: { status: 'ok', checks: { postgres: { status: 'ok' as const } } },
    monitoring: { errorRatePercent: 1, unhealthyWorkers: 0, systemHealth: 'healthy' as const },
    alerts: [
      {
        severity: 'warning',
        title: 'Poll failure: SNAPSHOT',
        summary: CANARY,
        firstSeen: EVAL_AT,
        lastSeen: EVAL_AT,
      },
    ],
    queues: [],
    queueMonitoring: { availability: 'observed', observedAt: EVAL_AT, scope: 'replica' },
    statusEvaluation: {
      aggregate: 'HEALTHY',
      overall: 'healthy',
      coverage: 'COMPLETE',
      evaluatedAt: EVAL_AT,
    },
    integrations: {
      dimo: { total: 2, connected: 1, disconnected: 1, tokenHealth: { developer: { status: 'VALID' } } },
    },
    observability: {
      metricsConfigured: true,
      grafanaConfigured: true,
      prometheusConfigured: true,
      alertmanagerConfigured: false,
      grafanaUrl: 'http://127.0.0.1:3000',
      prometheusUrl: 'http://127.0.0.1:9090',
    },
    ...overrides,
  });

  it('SEC01 — raw exceptions excluded from legacy moduleErrors', () => {
    expect(moduleErrorFromDependencyFailure(new Error(CANARY))).toBe('dependency_unavailable');
  });

  it('SEC02 — stack traces fail forbidden detector', () => {
    expect(containsForbiddenConsumerSubstring('Error: x\n    at Foo (/a.ts:1:1)')).toBe(true);
  });

  it('SEC05 SEC06 — infrastructure and privileged strings excluded from projected health', () => {
    const projected = projectPlatformHealthForConsumer(rawHealth());
    const serialized = JSON.stringify(projected);
    assertConsumerPayloadHasNoForbiddenSubstrings(serialized);
    expect(serialized).not.toContain('127.0.0.1');
    expect(serialized).not.toContain('grafanaUrl');
  });

  it('SEC07 SEC08 — nested provider alert text replaced by canonical summary', () => {
    const projected = projectPlatformHealthForConsumer(rawHealth());
    const alert = (projected.alerts as Array<{ summary: string; title: string }>)[0];
    expect(alert.title).toBe('Poll failure');
    expect(alert.summary).not.toContain('postgresql');
    expect(alert.summary).toContain('telemetry poll job failed');
  });

  it('SEC09 SEC10 — timeout and admission classifications preserved', () => {
    expect(classifyDashboardDependencyFailure(new OperationalDependencyDeadlineError('billing')).legacyMarker).toBe(
      P2B3_CALLER_DEADLINE_MARKER,
    );
    expect(classifyDashboardDependencyFailure(new OperationalDependencyAdmissionError('billing')).legacyMarker).toBe(
      P2B3_ADMISSION_BUSY_MARKER,
    );
  });

  it('SEC11 — response-to-log correlation continuity', () => {
    const correlationId = createMasterDashboardCorrelationId();
    const details = buildConsumerModuleErrorDetails({ billing: 'timeout' }, correlationId);
    expect(details.billing?.correlationId).toBe(correlationId);
  });

  it('SEC12 — sanitized server diagnostics omit exception bodies', () => {
    const logger = new Logger('p2b4-test');
    const lines: string[] = [];
    jest.spyOn(logger, 'warn').mockImplementation((msg) => lines.push(String(msg)));
    const correlationId = createMasterDashboardCorrelationId();
    moduleErrorFromDependencyFailure(new Error(CANARY), {
      dependency: 'billing',
      correlationId,
      logger,
    });
    const joined = lines.join('\n');
    expect(joined).not.toContain('postgresql://');
    expect(joined).toContain(correlationId);
    expect(JSON.parse(joined)).toMatchObject({
      event: 'master_dashboard_consumer_diagnostic',
      code: 'dependency_unavailable',
    });
  });

  it('SEC18 — legacy moduleError markers remain compatible', () => {
    expect(moduleErrorFromDependencyFailure(new OperationalDependencyDeadlineError('billing'))).toBe('timeout');
    expect(moduleErrorFromDependencyFailure(new OperationalDependencyAdmissionError('billing'))).toBe(
      'admission_unavailable',
    );
  });

  it('FIX03 forged accessClass marker cannot bypass projection', () => {
    const forged = {
      ...rawHealth(),
      observability: {
        accessClass: 'restricted_operational_runbook',
        metricsConfigured: true,
        grafanaConfigured: true,
        maliciousPayload: CANARY,
        grafanaUrl: 'http://127.0.0.1:3000',
      },
    };
    const projected = projectPlatformHealthForConsumer(forged);
    const serialized = JSON.stringify(projected);
    assertConsumerPayloadHasNoForbiddenSubstrings(serialized);
    expect(serialized).not.toContain('127.0.0.1');
    expect(serialized).not.toContain('maliciousPayload');
    expect(serialized).not.toContain('grafanaUrl');
  });

  it('incident path — consumer alert projection strips canary before incident composition', () => {
    const snapshot = platformHealthSnapshotForIncidentComposition(rawHealth());
    const alerts = (snapshot?.alerts ?? []) as Array<{ summary?: string }>;
    expect(alerts[0]?.summary).not.toContain('postgresql');
  });

  it('P2A/P2B3 semantics — null counts stay absent; DIMO developer status unchanged', () => {
    const projected = projectPlatformHealthForConsumer(
      rawHealth({
        integrations: { dimo: { tokenHealth: { developer: { status: 'EXPIRED' } } } },
      }),
    );
    const dimo = (projected.integrations as { dimo: Record<string, unknown> }).dimo;
    expect(dimo.total).toBeUndefined();
    expect((dimo.tokenHealth as { developer: { status: string } }).developer.status).toBe('EXPIRED');
  });

  it('platform ops alert groups never passthrough raw Alertmanager summary', () => {
    const group = projectConsumerPlatformOpsAlertGroup({
      id: 'am-0',
      sourceAlertname: 'CustomLeakAlert',
      sourceComponent: 'postgres',
      severity: 'critical',
      count: 2,
      affectedResources: '2 Alarm(e)',
      firstSeen: EVAL_AT,
      lastSeen: EVAL_AT,
      source: 'alertmanager',
    });
    expect(group?.summary).not.toContain('postgresql');
    expect(JSON.stringify(group)).not.toContain('postgres');
  });

  it('non-authoritative poll job labels use fingerprint without echoing credential material', () => {
    const once = projectPlatformHealthForConsumer(
      rawHealth({
        alerts: [
          {
            severity: 'critical',
            title: 'Poll failure: Bearer_sk_live_secret',
            summary: CANARY,
            firstSeen: EVAL_AT,
            lastSeen: EVAL_AT,
          },
        ],
      }),
    );
    const projected = projectPlatformHealthForConsumer(once as unknown as Record<string, unknown>);
    expect(projected).toEqual(once);
    const key = projected.alerts[0]?.incidentSourceKey ?? '';
    expect(key).toMatch(/^poll-failure:fp:[a-f0-9]{8}$/);
    expect(key).not.toContain('Bearer');
    expect(key).not.toContain('sk_live');
  });

  it('poll-failure variants keep distinct incidentSourceKey values', () => {
    const snap = rawHealth({
      alerts: [
        {
          severity: 'critical',
          title: 'Poll failure: SNAPSHOT',
          summary: CANARY,
          firstSeen: EVAL_AT,
          lastSeen: EVAL_AT,
        },
        {
          severity: 'critical',
          title: 'Poll failure: TRIP_BEHAVIOR_ENRICHMENT',
          summary: CANARY,
          firstSeen: EVAL_AT,
          lastSeen: EVAL_AT,
        },
      ],
    });
    const once = projectPlatformHealthForConsumer(snap);
    const projected = projectPlatformHealthForConsumer(once as unknown as Record<string, unknown>);
    expect(projected).toEqual(once);
    const keys = projected.alerts.map((a) => a.incidentSourceKey);
    expect(new Set(keys).size).toBe(2);
  });

  it('normalized alerts reject arbitrary incoming incidentSourceKey values', () => {
    const projected = projectPlatformHealthForConsumer(
      rawHealth({
        alerts: [
          {
            severity: 'critical',
            title: 'Poll failure',
            incidentSourceKey: 'poll-failure:Bearer_sk_live_secret',
            firstSeen: EVAL_AT,
            lastSeen: EVAL_AT,
          },
        ],
      }),
    );
    expect(projected.alerts[0]?.incidentSourceKey).toBe('Poll failure');
    expect(JSON.stringify(projected)).not.toContain('Bearer_sk_live_secret');
  });

  it('sanitized diagnostics reject forged correlation identifiers at runtime', () => {
    const logger = new Logger('p2b4-test');
    const spy = jest.spyOn(logger, 'warn').mockImplementation();
    expect(() =>
      logSanitizedConsumerDiagnostic(logger, {
        correlationId: 'not-valid',
        dependency: 'platformHealth',
        code: 'dependency_unavailable',
      }),
    ).toThrow('invalid_master_dashboard_correlation_id');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});