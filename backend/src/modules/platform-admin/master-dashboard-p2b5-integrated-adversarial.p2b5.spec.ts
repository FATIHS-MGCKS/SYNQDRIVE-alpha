import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import {
  createMasterDashboardP2b1RealJwtApp,
  issueP2b1AccessToken,
  P2B1_REAL_JWT_ROUTE,
} from './testing/master-dashboard-p2b1-real-jwt-http.harness';
import {
  DashboardDependencyAdmission,
  __resetDashboardDependencyAdmissionForTests,
  OperationalDependencyAdmissionError,
} from '../../synq/master-dashboard/p2b3-dependency-admission';
import { withCallerDeadline } from '../../synq/master-dashboard/p2b3-deadline';
import { OperationalDependencyDeadlineError } from '../../synq/master-dashboard/p2b3-caller-deadline-error';
import {
  assertConsumerPayloadHasNoForbiddenSubstrings,
  moduleErrorFromDependencyFailure,
  projectPlatformHealthForConsumer,
} from '../../synq/master-dashboard/p2b4-consumer-safe-error';
import { computeDomainStatus } from './platform-operational-status.projection';
import {
  providerDiagnosticCode,
  sanitizeR9GlobalCachePayload,
} from './dimo-r9-webhook-health/r9-global-cache-sanitizer';
import { R9_IGNITION_ID, R9_SPEED_ID } from './dimo-r9-webhook-health/dimo-r9-webhook-health.evaluator';

const CANARY = 'Bearer sk_live_leak postgresql://secret@prod userId=principal-a';

const resilienceUnknown = {
  generatedAt: '2026-11-30T12:00:00.000Z',
  overall: 'unknown' as const,
  postgres: { lastSuccessAt: null, status: 'unknown' as const },
  clickhouse: { lastSuccessAt: null, status: 'unknown' as const },
  offsite: { lastSyncAt: null, status: 'unknown' as const },
  restoreValidation: { lastRunAt: null, status: 'unknown' as const },
  source: 'none' as const,
};

function minimalR9Payload(overrides: Record<string, unknown> = {}) {
  const now = new Date().toISOString();
  return {
    generatedAt: now,
    checkedAt: now,
    cacheExpiresAt: now,
    isStale: false,
    staleReason: null,
    overall: 'DEGRADED',
    providerAccessState: 'AUTH_ERROR',
    lastSuccessfulProviderCheckAt: now,
    lastProviderError: { state: 'AUTH_ERROR', message: 'masked', at: now },
    refreshCadenceMs: 60_000,
    minManualRefreshIntervalMs: 60_000,
    rateLimitRetryAfterMs: null,
    servedFromCache: false,
    wakePipelineEvidence: 'NOT_EVALUATED',
    cohort: { expectedTokenIds: [1, 2], excludedTokenIds: [], excludedSubscribedTokenIds: [] },
    speed: {
      webhookId: R9_SPEED_ID,
      kind: 'speed',
      state: 'UNKNOWN',
      healthy: false,
      definition: null,
      subscriberTokenIds: [1],
      expectedSubscriberTokenIds: [1],
      subscriberCount: 1,
      alerts: [],
    },
    ignition: {
      webhookId: R9_IGNITION_ID,
      kind: 'ignition',
      state: 'UNKNOWN',
      healthy: false,
      definition: null,
      subscriberTokenIds: [1],
      expectedSubscriberTokenIds: [1],
      subscriberCount: 1,
      alerts: [],
    },
    diagnostics: [],
    ...overrides,
  };
}

describe('P2B.5 — integrated adversarial certification (INT01, INT05, INT07–INT09, INT12)', () => {
  afterEach(() => {
    __resetDashboardDependencyAdmissionForTests();
    jest.useRealTimers();
  });

  it('INT01 — authorization denial prevents dashboard dependency execution', async () => {
    const priorJwt = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-jwt-secret';
    const { app, harness, platformDashboardService } = await createMasterDashboardP2b1RealJwtApp();
    harness.platformPermissions.resolveJwtPermissions.mockImplementation(async (userId: string) =>
      userId === 'int01-delegate' ? [PLATFORM_PERMISSION_JWT_VALUES.MASTER_BILLING] : [],
    );
    const token = await issueP2b1AccessToken(harness, {
      id: 'int01-delegate',
      email: 'delegate@int01.test',
      platformRole: UserPlatformRole.USER,
    });
    platformDashboardService.getOperationalDashboard.mockClear();
    await request(app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
    await app.close();
    process.env.JWT_SECRET = priorJwt;
  });

  it('INT05 — admission saturation remains bounded across repeated requests', async () => {
    const gate = new DashboardDependencyAdmission(1);
    const hang = new Promise<void>(() => {});
    void gate.run('billing', () => hang);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeInstanceOf(OperationalDependencyAdmissionError);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeInstanceOf(OperationalDependencyAdmissionError);
    expect(gate.getInFlight('billing')).toBe(1);
  }, 10_000);

  it('INT07 — missing observations do not fabricate healthy worker domain or zero metrics', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: {
        readiness: { status: 'ok', checks: {} },
        queues: [],
        queueMonitoring: { availability: 'unknown' },
        integrations: { dimo: { total: 0, connected: 0, disconnected: 0 } },
      } as never,
      billing: null,
      resilience: resilienceUnknown,
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.worker).not.toBe('ok');
    const consumer = projectPlatformHealthForConsumer({
      generatedAt: '2026-11-30T10:00:00.000Z',
      overallStatus: 'healthy',
      readiness: { status: 'ok', checks: {} },
      integrations: { dimo: { total: null, connected: null, disconnected: null } },
      queueMonitoring: { availability: 'unknown' },
      queues: [],
    });
    const dimo = (consumer as { integrations?: { dimo?: Record<string, unknown> } }).integrations
      ?.dimo as Record<string, unknown> | undefined;
    expect(dimo?.total).toBeUndefined();
    expect(dimo?.connected).toBeUndefined();
    expect(dimo?.disconnected).toBeUndefined();
    expect(Object.keys(dimo ?? {})).toHaveLength(0);
  });

  it('INT08 — sensitive provider errors remain excluded during timeout and recovery', () => {
    const timeoutMarker = moduleErrorFromDependencyFailure(
      new OperationalDependencyDeadlineError('platformHealth'),
    );
    expect(timeoutMarker).toBe('timeout');
    const raw = {
      generatedAt: '2026-11-30T10:00:00.000Z',
      overallStatus: 'warning',
      readiness: { status: 'ok', checks: { postgres: { status: 'ok', detail: CANARY } } },
      monitoring: { errorRatePercent: 1, systemHealth: 'healthy', detail: CANARY },
      alerts: [{ severity: 'warning', title: 'Poll failure: SNAPSHOT', summary: CANARY }],
      queues: [],
    };
    const projected = projectPlatformHealthForConsumer(raw);
    const serialized = JSON.stringify(projected);
    assertConsumerPayloadHasNoForbiddenSubstrings(serialized);
    expect(serialized).not.toContain('sk_live');
    const recovered = projectPlatformHealthForConsumer({
      ...raw,
      alerts: [{ severity: 'info', title: 'All systems operational', summary: 'ok' }],
      monitoring: { errorRatePercent: 0.1, systemHealth: 'healthy' },
    });
    const recoveredSerialized = JSON.stringify(recovered);
    assertConsumerPayloadHasNoForbiddenSubstrings(recoveredSerialized);
    expect(recoveredSerialized).not.toContain('postgresql://');
  });

  it('INT12 — R9 global cache sanitizer is principal-independent', () => {
    const now = new Date().toISOString();
    const base = minimalR9Payload();
    const a = sanitizeR9GlobalCachePayload({
      ...base,
      lastProviderError: {
        state: 'AUTH_ERROR',
        message: `${CANARY} userId=principal-a`,
        at: now,
      },
    });
    const b = sanitizeR9GlobalCachePayload({
      ...base,
      lastProviderError: {
        state: 'AUTH_ERROR',
        message: `${CANARY} userId=principal-b`,
        at: now,
      },
    });
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(a!.lastProviderError?.message).toBe(providerDiagnosticCode('AUTH_ERROR'));
    expect(b!.lastProviderError?.message).toBe(providerDiagnosticCode('AUTH_ERROR'));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a)).not.toContain('sk_live');
  });
});