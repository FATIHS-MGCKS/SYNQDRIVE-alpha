import { Controller, Get, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { BillingAdminService } from '../billing/billing-admin.service';
import { SupportService } from '../support/support.service';
import { PlatformAdminService } from './platform-admin.service';
import {
  PlatformConnectivitySummaryService,
  PlatformDashboardService,
  PlatformResilienceStatusService,
} from './platform-dashboard.service';
import { PrismaService } from '@shared/database/prisma.service';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';

@Controller('test-operational')
class TestOperationalOnlyController {
  constructor(private readonly dashboard: PlatformDashboardService) {}

  @Get()
  getOperational() {
    return this.dashboard.getOperationalDashboard();
  }
}

describe('P2B.3 TIME06 — operational HTTP bounded response', () => {
  let app: INestApplication;

  beforeAll(async () => {
    jest.setTimeout(60_000);
    const platformAdmin = {
      getPlatformHealth: jest.fn(() => new Promise(() => {})),
    };
    const billingAdmin = {
      getOverview: jest.fn().mockResolvedValue({
        mrr: null,
        mrrIncomplete: true,
        activeSubscriptions: 0,
        failedPayments: 0,
      }),
    };
    const supportService = {
      getStats: jest.fn().mockResolvedValue({ totalOpen: 0, criticalOpen: 0 }),
      getNewest: jest.fn().mockResolvedValue([]),
    };
    const prisma = {
      activityLog: { findMany: jest.fn().mockResolvedValue([]) },
      organization: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      user: { count: jest.fn().mockResolvedValue(0) },
      prospect: { count: jest.fn().mockResolvedValue(0) },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
      vehicle: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [TestOperationalOnlyController],
      providers: [
        PlatformDashboardService,
        PlatformResilienceStatusService,
        PlatformConnectivitySummaryService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              if (key === 'masterDashboardP2b3') {
                return { budgets: MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT, maxInFlightPerDependency: 1 };
              }
              return undefined;
            },
          },
        },
        { provide: PlatformAdminService, useValue: platformAdmin },
        { provide: BillingAdminService, useValue: billingAdmin },
        { provide: SupportService, useValue: supportService },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    moduleRef.get(PlatformDashboardService).onModuleInit();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns JSON within composer budget when platform health hangs', async () => {
    const started = Date.now();
    const res = await request(app.getHttpServer()).get('/test-operational').expect(200);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeLessThan(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.DASHBOARD_COMPOSER_TIMEOUT_MS + 4000);
    expect(res.body?.moduleErrors?.platformHealth).toBe('timeout');
  }, 30_000);

});