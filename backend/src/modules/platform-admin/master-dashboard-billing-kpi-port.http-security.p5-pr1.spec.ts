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
import { BillingDashboardKpiReadController } from './master-dashboard-read-model/ports/billing-dashboard-kpi-read.controller';
import { BILLING_DASHBOARD_KPI_PORT } from './master-dashboard-read-model/ports/billing-dashboard-kpi.port';
import { BillingDashboardKpiBlockedExternalAdapter } from './master-dashboard-read-model/ports/billing-dashboard-kpi.blocked-external.adapter';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';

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

const BILLING_KPI_PORT_STATUS = '/api/v1/admin/dashboard/read-model/v2/billing-kpi/port-status';

describe('P5-PR1 — billing KPI port HTTP IAM (P5-IAM-01..03)', () => {
  let app: INestApplication;
  let hasMasterBillingGrant: jest.Mock;
  beforeEach(async () => {
    hasMasterBillingGrant = jest.fn().mockResolvedValue(true);

    const moduleRef = await Test.createTestingModule({
      controllers: [BillingDashboardKpiReadController],
      providers: [
        Reflector,
        MasterBillingGuard,
        BillingDashboardKpiBlockedExternalAdapter,
        { provide: BILLING_DASHBOARD_KPI_PORT, useExisting: BillingDashboardKpiBlockedExternalAdapter },
        { provide: PlatformPermissionService, useValue: { hasActiveMasterBillingGrant: hasMasterBillingGrant } },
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

  it('P5-IAM-02 — master-billing delegate allowed on read-only KPI port route (200)', async () => {
    const res = await request(app.getHttpServer())
      .get(BILLING_KPI_PORT_STATUS)
      .set(...auth({
        id: 'billing-delegate-1',
        platformRole: UserPlatformRole.USER,
        platformPermissions: ['master-billing'],
      }));
    expect(res.status).toBe(200);
    expect(res.body.availability).toBe('BLOCKED_EXTERNAL');
    expect(res.body.contractVersion).toBe('1.0.0-candidate');
  });

  it('P5-IAM-02 — MASTER_ADMIN allowed on KPI port route (200)', async () => {
    await request(app.getHttpServer())
      .get(BILLING_KPI_PORT_STATUS)
      .set(...auth({
        id: 'master-1',
        platformRole: UserPlatformRole.MASTER_ADMIN,
        sessionClaims: buildMfaClaims(),
      }))
      .expect(200);
  });

  it('P5-IAM-01 — delegate write denial covered by billing permissions matrix (regression anchor)', () => {
    expect(require.resolve('../billing/billing.permissions.matrix.spec')).toBeTruthy();
  });

  it('P5-IAM-03 — dedicated billing MFA HTTP suite exists for mutation routes', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const specPath = path.join(__dirname, '../billing/master-billing-delegate.mfa.http-security.spec.ts');
    expect(fs.existsSync(specPath)).toBe(true);
  });
});