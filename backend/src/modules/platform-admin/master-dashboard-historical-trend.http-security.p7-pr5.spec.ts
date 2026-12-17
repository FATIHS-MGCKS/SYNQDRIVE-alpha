import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';
import { MasterDashboardHistoricalTrendReadController } from './master-dashboard-read-model/historical/master-dashboard-historical-trend-read.controller';
import { MasterDashboardHistoricalTrendService } from './master-dashboard-historical/master-dashboard-historical-trend.service';

@Injectable()
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (!req.user) throw new UnauthorizedException('Missing authentication token');
    return true;
  }
}

function auth(user: Record<string, unknown> | null): [string, string] {
  return ['x-test-user', JSON.stringify(user)];
}

const TREND_PATH = '/api/v1/admin/dashboard/read-model/v2/historical/trend';
const QUERY =
  '?organizationId=a1b2c3d4-e5f6-7890-abcd-ef1234567890&factType=fleet.vehicle_count&subjectId=org-scope&bucketGrain=DAILY&from=2026-12-01T00:00:00.000Z&to=2026-12-16T00:00:00.000Z';

describe('P7-PR5 — historical trend HTTP IAM', () => {
  let app: INestApplication;
  let hasMasterBillingGrant: jest.Mock;
  let getTrendSeries: jest.Mock;

  beforeEach(async () => {
    hasMasterBillingGrant = jest.fn().mockResolvedValue(true);
    getTrendSeries = jest.fn().mockResolvedValue({
      contractVersion: '1.0.0',
      availability: 'INSUFFICIENT_DATA',
      series: {},
      points: [],
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [MasterDashboardHistoricalTrendReadController],
      providers: [
        Reflector,
        MasterBillingGuard,
        {
          provide: MasterDashboardHistoricalTrendService,
          useValue: { getTrendSeries },
        },
        {
          provide: PlatformPermissionService,
          useValue: { hasActiveMasterBillingGrant: hasMasterBillingGrant },
        },
        { provide: APP_GUARD, useClass: TestAuthGuard },
      ],
    }).compile();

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

  afterEach(async () => {
    await app.close();
  });

  it('P7-IAM-01 — unauthenticated trend request is rejected', async () => {
    await request(app.getHttpServer()).get(TREND_PATH + QUERY).expect(401);
  });

  it('P7-IAM-02 — master-billing delegate allowed on trend route (200)', async () => {
    const res = await request(app.getHttpServer())
      .get(TREND_PATH + QUERY)
      .set(
        ...auth({
          id: 'billing-delegate-1',
          platformRole: UserPlatformRole.USER,
          platformPermissions: ['master-billing'],
        }),
      );
    expect(res.status).toBe(200);
    expect(getTrendSeries).toHaveBeenCalled();
  });

  it('P7-IAM-02 — MASTER_ADMIN allowed on trend route (200)', async () => {
    await request(app.getHttpServer())
      .get(TREND_PATH + QUERY)
      .set(
        ...auth({
          id: 'master-1',
          platformRole: UserPlatformRole.MASTER_ADMIN,
          sessionClaims: buildMfaClaims(),
        }),
      )
      .expect(200);
  });

  it('P7-IAM-03 — user without master-billing grant is forbidden', async () => {
    hasMasterBillingGrant.mockResolvedValue(false);
    await request(app.getHttpServer())
      .get(TREND_PATH + QUERY)
      .set(
        ...auth({
          id: 'user-1',
          platformRole: UserPlatformRole.USER,
          platformPermissions: [],
        }),
      )
      .expect(403);
  });
});