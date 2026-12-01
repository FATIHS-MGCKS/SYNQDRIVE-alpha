import {
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  INestApplication,
  Injectable,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';
import { PrismaService } from '@shared/database/prisma.service';
import { BillingAdminService } from '../billing/billing-admin.service';
import { SupportService } from '../support/support.service';
import { PlatformAdminService } from './platform-admin.service';
import {
  PlatformConnectivitySummaryService,
  PlatformDashboardService,
  PlatformResilienceStatusService,
} from './platform-dashboard.service';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';

@Injectable()
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (!req.user) throw new UnauthorizedException('Missing authentication token');
    return true;
  }
}

/** Production path + guard stack; real composer (not simplified standalone get). */
@Controller('admin')
@UseGuards(TestAuthGuard)
class ProductionPathOperationalController {
  constructor(private readonly dashboard: PlatformDashboardService) {}

  @Get('dashboard/operational')
  getOperational() {
    return this.dashboard.getOperationalDashboard();
  }
}

const OPERATIONAL_ROUTE = '/api/v1/admin/dashboard/operational';

const masterUser = {
  id: 'p2b3-http-master',
  platformRole: UserPlatformRole.MASTER_ADMIN,
  organizationId: null,
  membershipRole: 'MASTER_ADMIN',
  sessionClaims: buildMfaClaims(),
};

describe('P2B.3 TIME06 — production operational HTTP (canonical auth boundary)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    jest.setTimeout(90_000);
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
      userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'mfa-1' }) },
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [ProductionPathOperationalController],
      providers: [
        PlatformDashboardService,
        PlatformResilienceStatusService,
        PlatformConnectivitySummaryService,
        TestAuthGuard,
        { provide: APP_GUARD, useExisting: TestAuthGuard },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'masterDashboardP2b3'
                ? { budgets: MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT, maxInFlightPerDependency: 1 }
                : undefined,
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
    app.setGlobalPrefix('api/v1');
    app.use(
      (req: { headers: Record<string, string>; user?: unknown }, _res: unknown, next: () => void) => {
        const header = req.headers['x-test-user'];
        if (!header) return next();
        try {
          req.user = JSON.parse(header);
        } catch {
          req.user = undefined;
        }
        next();
      },
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  function authHeader(): [string, string] {
    return ['x-test-user', JSON.stringify(masterUser)];
  }

  it('TIME06 returns JSON within composer budget when platform health hangs', async () => {
    const started = Date.now();
    const res = await request(app.getHttpServer())
      .get(OPERATIONAL_ROUTE)
      .set(...authHeader())
      .expect(200);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeLessThan(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.DASHBOARD_COMPOSER_TIMEOUT_MS + 4000);
    expect(res.body?.moduleErrors?.platformHealth).toBe('timeout');
  }, 30_000);

  it('concurrent authorized operational HTTP requests settle without composer admission deadlock', async () => {
    const started = Date.now();
    const [first, second] = await Promise.all([
      request(app.getHttpServer()).get(OPERATIONAL_ROUTE).set(...authHeader()).expect(200),
      request(app.getHttpServer()).get(OPERATIONAL_ROUTE).set(...authHeader()).expect(200),
    ]);
    expect(Date.now() - started).toBeLessThan(
      MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.DASHBOARD_COMPOSER_TIMEOUT_MS + 8000,
    );
    const healthMarkers = new Set(
      [first.body?.moduleErrors?.platformHealth, second.body?.moduleErrors?.platformHealth].filter(Boolean),
    );
    expect(healthMarkers.has('timeout') || healthMarkers.has('admission_unavailable')).toBe(true);
    expect(first.body?.connectivity).toBeDefined();
    expect(second.body?.connectivity).toBeDefined();
  }, 45_000);
});