import { Logger } from '@nestjs/common';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import {
  buildAlertIncidentSourceKey,
  projectPlatformHealthForConsumer,
} from '../../synq/master-dashboard/p2b4-consumer-safe-error';
import {
  providerDiagnosticCode,
  sanitizeR9GlobalCachePayload,
  walkForbiddenPrincipalKeys,
} from './dimo-r9-webhook-health/r9-global-cache-sanitizer';
import { R9_IGNITION_ID, R9_SPEED_ID } from './dimo-r9-webhook-health/dimo-r9-webhook-health.evaluator';
import { buildDashboardIncidents } from './platform-operational-status.projection';
import {
  createMasterDashboardP2b4RealJwtHttpContext,
  issueP2b1AccessToken,
  P2B4_REAL_JWT_ROUTES,
} from './testing/master-dashboard-p2b4-real-jwt-http.harness';

const EVAL_AT = '2026-11-30T10:00:00.000Z';
const STACK_CANARY = new Error('dependency failed');
STACK_CANARY.stack = `Error: postgresql://secret\n    at leak (/app/internal.ts:42:11)`;

describe('P2B.4 SEC closeout — bounded evidence (CLOSE02/CLOSE03)', () => {
  jest.setTimeout(60_000);

  describe('CLOSE02 incident identity security', () => {
    it('authoritative poll job types remain distinct; opaque fingerprint for unknown jobs', () => {
      const a = buildAlertIncidentSourceKey('Poll failure: SNAPSHOT', 'Poll failure');
      const b = buildAlertIncidentSourceKey('Poll failure: TRIP_BEHAVIOR_ENRICHMENT', 'Poll failure');
      expect(a).toBe('poll-failure:SNAPSHOT');
      expect(b).toBe('poll-failure:TRIP_BEHAVIOR_ENRICHMENT');
      expect(a).not.toBe(b);

      const malicious = 'Bearer_sk_live_abcdef';
      const key = buildAlertIncidentSourceKey(`Poll failure: ${malicious}`, 'Poll failure');
      expect(key).toMatch(/^poll-failure:fp:[a-f0-9]{8}$/);
      expect(key).not.toContain('Bearer');
      expect(key).not.toContain('sk_live');
    });

    it('projection idempotence and stable incidentSourceKey across nested projection', () => {
      const snap = {
        generatedAt: EVAL_AT,
        overallStatus: 'healthy',
        alerts: [
          {
            severity: 'warning',
            title: 'Poll failure: SNAPSHOT',
            summary: 'leak',
            firstSeen: EVAL_AT,
            lastSeen: EVAL_AT,
          },
        ],
      };
      const once = projectPlatformHealthForConsumer(snap);
      const twice = projectPlatformHealthForConsumer(once as unknown as Record<string, unknown>);
      expect(once).toEqual(twice);
      expect(once.alerts[0]?.incidentSourceKey).toBe('poll-failure:SNAPSHOT');
      const resilience = {
        generatedAt: EVAL_AT,
        overall: 'unknown' as const,
        postgres: { lastSuccessAt: null, status: 'unknown' as const },
        clickhouse: { lastSuccessAt: null, status: 'unknown' as const },
        offsite: { lastSyncAt: null, status: 'unknown' as const },
        restoreValidation: { lastRunAt: null, status: 'unknown' as const },
        source: 'none' as const,
      };
      const onceIncidents = buildDashboardIncidents({
        platformHealth: once as never,
        billing: null,
        resilience,
        supportCriticalOpen: 0,
        evaluatedAt: EVAL_AT,
      });
      const twiceIncidents = buildDashboardIncidents({
        platformHealth: twice as never,
        billing: null,
        resilience,
        supportCriticalOpen: 0,
        evaluatedAt: EVAL_AT,
      });
      expect(twiceIncidents.map((incident) => incident.id)).toEqual(
        onceIncidents.map((incident) => incident.id),
      );
    });
  });

  describe('CLOSE03 SEC02/SEC11/SEC19/SEC20', () => {
    const priorJwt = process.env.JWT_SECRET;
    const composePlatformHealthSnapshot = jest.fn();
    const billingAdmin = { getOverview: jest.fn() };
    const supportService = {
      getStats: jest.fn().mockResolvedValue({ totalOpen: 0, criticalOpen: 0 }),
      getNewest: jest.fn().mockResolvedValue([]),
    };
    const resilienceStatus = {
      getResilienceStatus: jest.fn().mockReturnValue({
        generatedAt: EVAL_AT,
        overall: 'unknown',
        postgres: { lastSuccessAt: null, status: 'unknown' },
        clickhouse: { lastSuccessAt: null, status: 'unknown' },
        offsite: { lastSyncAt: null, status: 'unknown' },
        restoreValidation: { lastRunAt: null, status: 'unknown' },
        source: 'none',
      }),
    };
    const prismaDashboard = {
      activityLog: { findMany: jest.fn().mockResolvedValue([]) },
      organization: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      user: { count: jest.fn().mockResolvedValue(0) },
      prospect: { count: jest.fn().mockResolvedValue(0) },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const alertmanager = {
      getSummary: jest.fn().mockResolvedValue({ available: false, firingCritical: 0, firingWarning: 0 }),
      getAlertGroups: jest.fn().mockResolvedValue([]),
      getAlertmanagerUrl: jest.fn().mockReturnValue(null),
    };

    let ctx: Awaited<ReturnType<typeof createMasterDashboardP2b4RealJwtHttpContext>>;
    let masterToken: string;
    const diagnosticLines: string[] = [];

    beforeAll(async () => {
      process.env.JWT_SECRET = 'test-jwt-secret';
      jest.spyOn(Logger.prototype, 'warn').mockImplementation((msg) => {
        diagnosticLines.push(String(msg));
      });
      ctx = await createMasterDashboardP2b4RealJwtHttpContext({
        budgets: MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT,
        maxInFlightPerDependency: 1,
        composePlatformHealthSnapshot,
        billingAdminService: billingAdmin,
        supportService,
        resilienceStatusService: resilienceStatus,
        prismaDashboard,
        alertmanager,
      });
      masterToken = await issueP2b1AccessToken(ctx.harness, {
        id: 'p2b4-sec-master',
        email: 'master@p2b4-sec.test',
        platformRole: UserPlatformRole.MASTER_ADMIN,
      });
    });

    afterAll(async () => {
      await ctx?.app.close();
      jest.restoreAllMocks();
      if (priorJwt === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = priorJwt;
    });

    beforeEach(() => {
      diagnosticLines.length = 0;
      Object.values(ctx.persistenceWrites).forEach((write) => write.mockClear());
      Object.values(ctx.telemetryEmissions).forEach((emit) => emit.mockClear());
      composePlatformHealthSnapshot.mockResolvedValue({
        generatedAt: EVAL_AT,
        overallStatus: 'healthy',
        readiness: { status: 'ok', checks: {} },
        monitoring: { systemHealth: 'healthy' },
        alerts: [],
        queues: [],
        integrations: { dimo: { total: 0, connected: 0, disconnected: 0 } },
        observability: { metricsConfigured: true },
      });
      billingAdmin.getOverview.mockResolvedValue({});
    });

    it('SEC02 — HTTP operational payload excludes stack trace text from dependency failure', async () => {
      billingAdmin.getOverview.mockRejectedValueOnce(STACK_CANARY);
      const res = await request(ctx.app.getHttpServer())
        .get(P2B4_REAL_JWT_ROUTES.operational)
        .set('Authorization', `Bearer ${masterToken}`)
        .expect(200);
      const body = JSON.stringify(res.body);
      expect(body).not.toContain('postgresql://');
      expect(body).not.toContain('internal.ts');
      expect(body).not.toContain('at leak');
    });

    it('SEC11 — dependency failure emits sanitized diagnostic log correlated with response', async () => {
      billingAdmin.getOverview.mockRejectedValueOnce(STACK_CANARY);
      const res = await request(ctx.app.getHttpServer())
        .get(P2B4_REAL_JWT_ROUTES.operational)
        .set('Authorization', `Bearer ${masterToken}`)
        .expect(200);
      const correlationId = res.body.correlationId as string;
      expect(correlationId).toMatch(/^[a-f0-9]{16}$/);
      const joined = diagnosticLines.join('\n');
      expect(joined).toContain(correlationId);
      expect(joined).not.toContain('postgresql://');
      const parsed = JSON.parse(diagnosticLines.find((l) => l.includes('master_dashboard_consumer_diagnostic'))!);
      expect(parsed.correlationId).toBe(correlationId);
      expect(parsed.code).toBe('dependency_unavailable');
    });

    it('SEC19 — R9 runtime sanitizer rejects credential material in cache payload', () => {
      const now = new Date().toISOString();
      const canary = 'Bearer CANARY_R9_TOKEN userId=canary-user';
      const out = sanitizeR9GlobalCachePayload({
        generatedAt: now,
        checkedAt: now,
        cacheExpiresAt: now,
        isStale: false,
        staleReason: null,
        overall: 'DEGRADED',
        providerAccessState: 'AUTH_ERROR',
        lastSuccessfulProviderCheckAt: now,
        lastProviderError: { state: 'AUTH_ERROR', message: canary, at: now },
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
      });
      expect(out).not.toBeNull();
      expect(out!.lastProviderError?.message).toBe(providerDiagnosticCode('AUTH_ERROR'));
      expect(JSON.stringify(out)).not.toMatch(/CANARY_R9_TOKEN|canary-user/);
      expect(walkForbiddenPrincipalKeys(out)).toEqual([]);
    });

    it('SEC20 — consumer HTTP and diagnostics never emit sensitive canary material', async () => {
      composePlatformHealthSnapshot.mockResolvedValueOnce({
        generatedAt: EVAL_AT,
        overallStatus: 'healthy',
        readiness: { status: 'ok', checks: {} },
        monitoring: { systemHealth: 'healthy' },
        alerts: [],
        queues: [],
        integrations: { dimo: { total: 0, connected: 0, disconnected: 0 } },
        observability: {
          metricsConfigured: true,
          grafanaUrl: 'http://secret:3000',
          sshTunnelExample: 'ssh root@srv1374778.hstgr.cloud',
        },
      });
      billingAdmin.getOverview.mockRejectedValueOnce(STACK_CANARY);
      const healthRes = await request(ctx.app.getHttpServer())
        .get(P2B4_REAL_JWT_ROUTES.platformHealth)
        .set('Authorization', `Bearer ${masterToken}`)
        .expect(200);
      expect(JSON.stringify(healthRes.body)).not.toContain('secret:3000');
      expect(JSON.stringify(healthRes.body)).not.toContain('srv1374778');
      await request(ctx.app.getHttpServer())
        .get(P2B4_REAL_JWT_ROUTES.operational)
        .set('Authorization', `Bearer ${masterToken}`)
        .expect(200);
      expect(diagnosticLines.join('\n')).not.toContain('postgresql://');
      expect(diagnosticLines.join('\n')).not.toContain('internal.ts');
      const persistenceWire = JSON.stringify(
        Object.values(ctx.persistenceWrites).flatMap((write) => write.mock.calls),
      );
      const telemetryWire = JSON.stringify(
        Object.values(ctx.telemetryEmissions).flatMap((emit) => emit.mock.calls),
      );
      for (const write of Object.values(ctx.persistenceWrites)) {
        expect(write).not.toHaveBeenCalled();
      }
      for (const emit of Object.values(ctx.telemetryEmissions)) {
        expect(emit).not.toHaveBeenCalled();
      }
      expect(persistenceWire).not.toContain('postgresql://');
      expect(persistenceWire).not.toContain('sk_test');
      expect(telemetryWire).not.toContain('postgresql://');
      expect(telemetryWire).not.toContain('sk_test');
    });
  });
});