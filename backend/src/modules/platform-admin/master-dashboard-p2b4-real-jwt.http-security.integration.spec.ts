import { Controller, Get, INestApplication, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { ConfigService } from '@nestjs/config';
import { BillingAdminService } from '@modules/billing/billing-admin.service';
import { SupportService } from '@modules/support/support.service';
import { PlatformConnectivitySummaryService, PlatformResilienceStatusService } from './platform-dashboard.service';
import { PlatformAdminService } from './platform-admin.service';
import { PlatformOpsAlertmanagerService } from './platform-ops-alertmanager.service';
import { PlatformOpsInfrastructureService } from './platform-ops-infrastructure.service';
import { PlatformOpsDiS4Service } from './platform-ops-di-s4.service';
import { PlatformOpsService } from './platform-ops.service';
import { assertConsumerPayloadHasNoForbiddenSubstrings } from '../../synq/master-dashboard/p2b4-consumer-safe-error';

const CANARY = 'postgresql://user:secret@127.0.0.1:5432/x Bearer sk_test_xxx ssh root@srv1374778.hstgr.cloud';

@Injectable()
class AllowAllAuthGuard implements CanActivate {
  canActivate(_ctx: ExecutionContext): boolean {
    return true;
  }
}

@Controller('api/v1/admin/ops')
class P2b4OpsHttpProbeController {
  constructor(private readonly ops: PlatformOpsService) {}

  @Get('alerts')
  getAlerts() {
    return this.ops.getAlerts();
  }
}

describe('P2B.4 — HTTP transport consumer security (ops alerts)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const alertmanager = {
      getSummary: jest.fn().mockResolvedValue({
        generatedAt: new Date().toISOString(),
        available: true,
        firingCritical: 1,
        firingWarning: 0,
        pending: 0,
        silenced: 0,
        lastNotificationAt: null,
        source: 'alertmanager',
      }),
      getAlertGroups: jest.fn().mockResolvedValue([
        {
          alertname: 'CustomSensitiveAlert',
          severity: 'critical',
          component: 'postgres',
          count: 1,
          summary: CANARY,
          firstSeen: new Date().toISOString(),
          lastSeen: new Date().toISOString(),
          silenced: false,
          pending: false,
        },
      ]),
      getAlertmanagerUrl: jest.fn().mockReturnValue('http://127.0.0.1:9093'),
    };
    const platformAdmin = {
      composePlatformHealthSnapshot: jest.fn().mockResolvedValue({
        generatedAt: new Date().toISOString(),
        overallStatus: 'healthy',
        readiness: { status: 'ok', checks: {} },
        monitoring: { errorRatePercent: 0, unhealthyWorkers: 0, systemHealth: 'healthy' },
        alerts: [],
        queues: [],
        queueMonitoring: { availability: 'observed', observedAt: new Date().toISOString(), scope: 'replica' },
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: new Date().toISOString(),
        },
        integrations: { dimo: { total: 0, connected: 0, disconnected: 0 } },
        observability: { metricsConfigured: true },
      }),
      getMonitoringWorkers: jest.fn().mockResolvedValue([]),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [P2b4OpsHttpProbeController],
      providers: [
        PlatformOpsService,
        { provide: AllowAllAuthGuard, useClass: AllowAllAuthGuard },
        { provide: PlatformAdminService, useValue: platformAdmin },
        { provide: PlatformOpsAlertmanagerService, useValue: alertmanager },
        { provide: PlatformOpsInfrastructureService, useValue: { getSummary: jest.fn().mockResolvedValue({ available: false }) } },
        { provide: PlatformOpsDiS4Service, useValue: {} },
        {
          provide: PlatformResilienceStatusService,
          useValue: {
            getResilienceStatus: jest.fn().mockReturnValue({
              generatedAt: new Date().toISOString(),
              overall: 'unknown',
              postgres: { status: 'unknown', lastSuccessAt: null },
              clickhouse: { status: 'unknown', lastSuccessAt: null },
              offsite: { status: 'unknown', lastSyncAt: null },
              restoreValidation: { status: 'unknown', lastRunAt: null },
              source: 'none',
            }),
          },
        },
        {
          provide: PlatformConnectivitySummaryService,
          useValue: {
            getPlatformSummary: jest.fn().mockResolvedValue({
              generatedAt: new Date().toISOString(),
              dimoLinkedVehicles: 0,
              freshness: { live: 0, standby: 0, signal_delayed: 0, offline: 0, no_signal: 0 },
              platform: {
                dimoTotal: 0,
                dimoConnected: 0,
                dimoDisconnected: 0,
                pollErrorRatePercent: 0,
                tokenHealthStatus: 'unknown',
              },
            }),
          },
        },
        { provide: BillingAdminService, useValue: { getOverview: jest.fn().mockResolvedValue({}) } },
        { provide: SupportService, useValue: { getStats: jest.fn().mockResolvedValue({}) } },
        {
          provide: ConfigService,
          useValue: { get: jest.fn((key: string) => (key === 'METRICS_BEARER_TOKEN' ? 'token' : undefined)) },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('SEC05/SEC07 — HTTP serialized ops alerts exclude raw Alertmanager provider strings', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/admin/ops/alerts').expect(200);
    const body = JSON.stringify(res.body);
    assertConsumerPayloadHasNoForbiddenSubstrings(body);
    expect(body).not.toContain('CustomSensitiveAlert');
    expect(body).not.toContain('postgresql');
    expect(res.body.groups[0]?.summary).toBe('A platform monitoring alert is active in the selected window.');
  });
});