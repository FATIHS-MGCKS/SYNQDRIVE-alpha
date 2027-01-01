import { Reflector } from '@nestjs/core';
import { UserPlatformRole } from '@prisma/client';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { INestApplication, CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { RolesGuard } from '@shared/auth/roles.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MASTER_ADMIN_MFA_ACTION_KEY } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { OrganizationsOperationalService } from './organizations-operational.service';
import { PaymentsAccessService } from '@modules/payments/payments-access.service';
import { OrganizationsDuplicateCheckService } from './organizations-duplicate-check.service';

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

describe('Organizations duplicate-check — HTTP security', () => {
  let app: INestApplication;
  const check = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrganizationsController],
      providers: [
        { provide: OrganizationsService, useValue: {} },
        { provide: OrganizationsOperationalService, useValue: {} },
        { provide: PaymentsAccessService, useValue: {} },
        { provide: OrganizationsDuplicateCheckService, useValue: { check } },
        Reflector,
      ],
    })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const req = ctx.switchToHttp().getRequest();
          return req.user?.platformRole === UserPlatformRole.MASTER_ADMIN;
        },
      })
      .overrideGuard(MasterAdminMfaGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use((req: { headers: Record<string, string | undefined>; user?: unknown }, _res: unknown, next: () => void) => {
      const raw = req.headers['x-test-user'];
      if (raw) {
        try {
          req.user = JSON.parse(raw);
        } catch {
          /* ignore */
        }
      }
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    check.mockResolvedValue({
      outcome: 'NO_MATCH',
      checkId: 'chk-1',
      normalized: {},
      candidates: [],
    });
  });

  it('controller class requires MASTER_ORGANIZATION step-up', () => {
    expect(
      Reflect.getMetadata(MASTER_ADMIN_MFA_ACTION_KEY, OrganizationsController),
    ).toBe(STEP_UP_ACTION.MASTER_ORGANIZATION);
  });

  it('POST duplicate-check — MASTER_ADMIN succeeds', async () => {
    const master = { id: 'ma-1', platformRole: UserPlatformRole.MASTER_ADMIN };
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/organizations/duplicate-check')
      .set(...auth(master))
      .send({ vatId: 'DE123' });

    expect(res.status).toBe(200);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('POST duplicate-check — non-master rejected', async () => {
    const tenant = { id: 'u-1', platformRole: UserPlatformRole.USER };
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/organizations/duplicate-check')
      .set(...auth(tenant))
      .send({ vatId: 'DE123' });

    expect(res.status).toBe(403);
    expect(check).not.toHaveBeenCalled();
  });
});