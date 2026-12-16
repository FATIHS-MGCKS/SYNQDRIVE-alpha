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
import { BillingDashboardKpiReadController } from './billing-dashboard-kpi-read.controller';
import { BillingDashboardKpiProducerService } from './billing-dashboard-kpi-producer.service';
import { billingKpiProducerBlockedExternal, billingKpiProducerOk } from './billing-dashboard-kpi-producer.types';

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

const PORT_STATUS = '/api/v1/admin/billing/dashboard-kpi/v1/port-status';
const FINANCIAL =
  '/api/v1/admin/billing/dashboard-kpi/v1/financial-snapshot?windowStart=2026-01-01T00:00:00.000Z&windowEnd=2026-01-31T23:59:59.999Z';
const CLASSIFICATION =
  '/api/v1/admin/billing/dashboard-kpi/v1/commercial-classification/__SYNQDRIVE_PLATFORM_AGGREGATE__';

describe('BILLING-KPI-PR5 — billing dashboard KPI producer HTTP IAM', () => {
  let app: INestApplication;
  let hasMasterBillingGrant: jest.Mock;

  const producer = {
    getContractedMrr: jest.fn(),
    getInvoicedRecurring: jest.fn(),
    getUsageEstimate: jest.fn(),
    getCollectedCash: jest.fn(),
    getReceivables: jest.fn(),
    getReconciliationDriftCount: jest.fn(),
    getProductAttribution: jest.fn(),
    getCommercialClassification: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    hasMasterBillingGrant = jest.fn().mockResolvedValue(true);
    producer.getReconciliationDriftCount.mockResolvedValue(billingKpiProducerOk({ driftCount: 0 }));
    producer.getContractedMrr.mockResolvedValue(
      billingKpiProducerOk({
        minorUnits: 100,
        currency: 'EUR',
        stripeEnvironment: 'TEST',
        commercialScope: 'COMMERCIAL',
      }),
    );
    producer.getInvoicedRecurring.mockResolvedValue(
      billingKpiProducerOk({
        minorUnits: 100,
        currency: 'EUR',
        stripeEnvironment: 'TEST',
        commercialScope: 'COMMERCIAL',
        invoiceCount: 1,
      }),
    );
    producer.getUsageEstimate.mockResolvedValue(
      billingKpiProducerOk({ minorUnits: 0, currency: 'EUR', confidence: 'UNKNOWN' }),
    );
    producer.getCollectedCash.mockResolvedValue(billingKpiProducerOk({ minorUnits: 0, currency: 'EUR' }));
    producer.getReceivables.mockResolvedValue(billingKpiProducerOk({ minorUnits: 0, currency: 'EUR' }));
    producer.getProductAttribution.mockResolvedValue(billingKpiProducerOk([]));
    producer.getCommercialClassification.mockResolvedValue(billingKpiProducerOk('COMMERCIAL'));

    const moduleRef = await Test.createTestingModule({
      controllers: [BillingDashboardKpiReadController],
      providers: [
        Reflector,
        MasterBillingGuard,
        { provide: BillingDashboardKpiProducerService, useValue: producer },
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

  it('P5-IAM-02 — master-billing delegate allowed on producer read routes (200)', async () => {
    await request(app.getHttpServer())
      .get(PORT_STATUS)
      .set(
        ...auth({
          id: 'billing-delegate-1',
          platformRole: UserPlatformRole.USER,
          platformPermissions: ['master-billing'],
        }),
      )
      .expect(200);

    await request(app.getHttpServer())
      .get(FINANCIAL)
      .set(
        ...auth({
          id: 'billing-delegate-1',
          platformRole: UserPlatformRole.USER,
          platformPermissions: ['master-billing'],
        }),
      )
      .expect(200);
  });

  it('P5-IAM-02 — MASTER_ADMIN allowed on producer read routes (200)', async () => {
    await request(app.getHttpServer())
      .get(CLASSIFICATION)
      .set(
        ...auth({
          id: 'master-1',
          platformRole: UserPlatformRole.MASTER_ADMIN,
          sessionClaims: buildMfaClaims(),
        }),
      )
      .expect(200);
  });

  it('P5-IAM-01 — tenant org admin denied on producer KPI reads (403)', async () => {
    hasMasterBillingGrant.mockResolvedValue(false);
    await request(app.getHttpServer())
      .get(PORT_STATUS)
      .set(
        ...auth({
          id: 'org-admin-1',
          platformRole: UserPlatformRole.USER,
          membershipRole: 'ORG_ADMIN',
          organizationId: 'org-tenant',
          platformPermissions: [],
        }),
      )
      .expect(403);
  });

  it('P5-IAM-01 — delegate without active grant denied (403)', async () => {
    hasMasterBillingGrant.mockResolvedValue(false);
    await request(app.getHttpServer())
      .get(FINANCIAL)
      .set(
        ...auth({
          id: 'revoked-delegate',
          platformRole: UserPlatformRole.USER,
          platformPermissions: ['master-billing'],
        }),
      )
      .expect(403);
  });

  it('P5-IAM-03 — KPI read routes do not require MFA step-up (delegate 200 without sessionClaims)', async () => {
    const res = await request(app.getHttpServer())
      .get(PORT_STATUS)
      .set(
        ...auth({
          id: 'billing-delegate-1',
          platformRole: UserPlatformRole.USER,
          platformPermissions: ['master-billing'],
        }),
      );
    expect(res.status).toBe(200);
    expect(res.body.availability).toBe('READY');
  });

  it('P5-IAM-03 — billing mutation MFA HTTP suite remains separate (regression anchor)', () => {
    expect(require.resolve('../master-billing-delegate.mfa.http-security.spec')).toBeTruthy();
  });

  it('SEC-NB-002 — platform aggregate sentinel readable without forged tenant bleed', async () => {
    const res = await request(app.getHttpServer())
      .get(CLASSIFICATION)
      .set(
        ...auth({
          id: 'billing-delegate-1',
          platformRole: UserPlatformRole.USER,
          platformPermissions: ['master-billing'],
        }),
      )
      .expect(200);
    expect(res.body.classification.ok).toBe(true);
    expect(producer.getCommercialClassification).toHaveBeenCalledWith('__SYNQDRIVE_PLATFORM_AGGREGATE__');
  });

  it('propagates BLOCKED_EXTERNAL on port-status without fabricating values', async () => {
    producer.getReconciliationDriftCount.mockResolvedValue(billingKpiProducerBlockedExternal());
    const res = await request(app.getHttpServer())
      .get(PORT_STATUS)
      .set(
        ...auth({
          id: 'master-1',
          platformRole: UserPlatformRole.MASTER_ADMIN,
        }),
      )
      .expect(200);
    expect(res.body.availability).toBe('BLOCKED_EXTERNAL');
    expect(res.body.errorCode).toBe('BLOCKED_EXTERNAL');
  });
});