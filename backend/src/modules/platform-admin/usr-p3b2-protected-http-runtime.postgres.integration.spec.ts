/**
 * W03 — real HTTP PermissionsGuard protected-resource proof (PostgreSQL).
 */
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import {
  BusinessType,
  MembershipRole,
  MembershipStatus,
  OrgProductStatus,
  OrganizationStatus,
  PrismaClient,
  ProductSlug,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import * as request from 'supertest';
import { ensureOrganizationProductEntitlement } from '@modules/vehicle-onboarding/testing/org-product-test.harness';
import { createP6Pr5bBookingsHttpApp } from '@modules/bookings/testing/p6-pr5b-bookings-http-nest.harness';
import { createUsrP3b2StationsHttpApp } from './testing/usr-p3b2-stations-http-nest.harness';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import {
  assertUsrP3b1DisposableDb,
  issueOrgBoundSession,
  USR_P3B1_JWT_SECRET,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

@Injectable()
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (!req.user) throw new UnauthorizedException('Missing authentication token');
    return true;
  }
}

function orgUser(orgId: string, userId: string) {
  return {
    id: userId,
    email: `org-${userId.slice(0, 8)}@test.local`,
    platformRole: UserPlatformRole.USER,
    organizationId: orgId,
  };
}

function authHeader(user: Record<string, unknown>): [string, string] {
  return ['x-test-user', JSON.stringify(user)];
}

(run ? describe : describe.skip)('USR-P3B.2 protected HTTP runtime (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let app: INestApplication;
  let stationsApp: INestApplication;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleService: ReturnType<typeof createUsrP3b2Stack>['roleService'];
  let roleVersion: ReturnType<typeof createUsrP3b2Stack>['roleVersion'];
  let refresh: ReturnType<typeof createUsrP3b2Stack>['p2']['refresh'];
  let authority: ReturnType<typeof createUsrP3b2Stack>['p2']['authority'];

  beforeAll(async () => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    process.env.JWT_SECRET = USR_P3B1_JWT_SECRET;
    prisma = new PrismaClient();
    const stack = createUsrP3b2Stack(prisma);
    roleOps = stack.roleOps;
    roleService = stack.roleService;
    roleVersion = stack.roleVersion;
    refresh = stack.p2.refresh;
    authority = stack.p2.authority;
    app = await createP6Pr5bBookingsHttpApp(prisma, jest.fn(), TestAuthGuard);
    stationsApp = await createUsrP3b2StationsHttpApp(prisma, TestAuthGuard);
  });

  afterAll(async () => {
    await app?.close();
    await stationsApp?.close();
    await prisma?.$disconnect();
  });

  async function seedBookingWriter() {
    const orgId = randomUUID();
    const userId = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'HTTP perm',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await ensureOrganizationProductEntitlement(prisma, orgId, ProductSlug.RENTAL, OrgProductStatus.ACTIVE);
    await prisma.user.create({
      data: {
        id: userId,
        email: `bw-${userId.slice(0, 8)}@test.local`,
        platformRole: UserPlatformRole.USER,
        status: 'ACTIVE',
      },
    });
    const actorId = randomUUID();
    await prisma.user.create({
      data: {
        id: actorId,
        email: `ma-${actorId.slice(0, 8)}@test.local`,
        platformRole: UserPlatformRole.MASTER_ADMIN,
        status: 'ACTIVE',
      },
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const mem = await prisma.organizationMembership.create({
      data: {
        userId,
        organizationId: orgId,
        role: MembershipRole.WORKER,
        status: MembershipStatus.ACTIVE,
        permissions: { bookings: { read: true, write: true } },
      },
    });
    const session = await issueOrgBoundSession(refresh, {
      userId,
      email: `bw-${userId.slice(0, 8)}@test.local`,
      organizationId: orgId,
      membershipId: mem.id,
      membershipVersion: mem.membershipVersion,
      role: MembershipRole.WORKER,
    });
    return { orgId, userId, mem, actorId, session };
  }

  it('W03 — POST bookings denied after downgrade; GET read still allowed on fresh session', async () => {
    const { orgId, userId, mem, actorId, session } = await seedBookingWriter();
    const base = `/api/v1/organizations/${orgId}/bookings`;
    const reqUser = orgUser(orgId, userId);
    await request(app.getHttpServer())
      .get(base)
      .set(...authHeader(reqUser))
      .expect(200);
    const beforeWrite = await request(app.getHttpServer())
      .post(base)
      .set(...authHeader(reqUser))
      .send({ customerId: randomUUID(), vehicleId: randomUUID() });
    expect(beforeWrite.status).not.toBe(403);
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const { trustedInternalMaAuditReq } = await import('./testing/usr-p3b1-pg.harness');
    await roleOps.changeMembershipRole(
      userId,
      mem.id,
      {
        idempotencyKey: `w03-down-${randomUUID()}`,
        organizationRoleId: workerRole!.id,
      },
      actorId,
      trustedInternalMaAuditReq,
    );
    const { decodeAccessToken } = await import('./testing/usr-p3b1-pg.harness');
    await expect(
      authority.validateAccessJwt(decodeAccessToken(session.accessToken) as never),
    ).rejects.toThrow();
    await expect(refresh.rotate(session.refreshToken)).rejects.toThrow(/no longer valid/i);
    const updated = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    const fresh = await issueOrgBoundSession(refresh, {
      userId,
      email: `bw-${userId.slice(0, 8)}@test.local`,
      organizationId: orgId,
      membershipId: mem.id,
      membershipVersion: updated.membershipVersion,
      role: MembershipRole.WORKER,
    });
    expect(decodeAccessToken(fresh.accessToken)).toBeTruthy();
    await request(app.getHttpServer())
      .post(base)
      .set(...authHeader(reqUser))
      .send({ customerId: randomUUID(), vehicleId: randomUUID() })
      .expect(403);
    await request(app.getHttpServer())
      .get(base)
      .set(...authHeader(reqUser))
      .expect(200);
    const view = await roleOps.getMembershipRoleAccess(userId, mem.id);
    expect(view.permissions.effective?.bookings?.write).not.toBe(true);
    expect(view.permissions.effective?.bookings?.read).toBe(true);
  });

  it('W03 — station scope denied on removed station; retained station still readable', async () => {
    const orgId = randomUUID();
    const userId = randomUUID();
    const actorId = randomUUID();
    const stationA = randomUUID();
    const stationB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'Station scope',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await ensureOrganizationProductEntitlement(prisma, orgId, ProductSlug.RENTAL, OrgProductStatus.ACTIVE);
    await prisma.user.createMany({
      data: [
        {
          id: userId,
          email: `st-${userId.slice(0, 8)}@test.local`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
        {
          id: actorId,
          email: `ma-${actorId.slice(0, 8)}@test.local`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await prisma.station.createMany({
      data: [
        { id: stationA, organizationId: orgId, name: 'Station A' },
        { id: stationB, organizationId: orgId, name: 'Station B' },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const narrowRole = await roleService.createRole(
      orgId,
      {
        name: 'Stations B only',
        membershipRole: MembershipRole.WORKER,
        permissions: { stations: { read: true, write: false, manage: false } },
        defaultStationIds: [stationB],
      },
      actorId,
    );
    const mem = await prisma.organizationMembership.create({
      data: {
        userId,
        organizationId: orgId,
        role: MembershipRole.WORKER,
        status: MembershipStatus.ACTIVE,
        permissions: { stations: { read: true, write: false, manage: false } },
        stationIds: [stationA, stationB],
      },
    });
    const reqUser = orgUser(orgId, userId);
    const base = (id: string) => `/api/v1/organizations/${orgId}/stations/${id}`;
    await request(stationsApp.getHttpServer()).get(base(stationA)).set(...authHeader(reqUser)).expect(200);
    await request(stationsApp.getHttpServer()).get(base(stationB)).set(...authHeader(reqUser)).expect(200);
    const { trustedInternalMaAuditReq } = await import('./testing/usr-p3b1-pg.harness');
    await roleOps.changeMembershipRole(
      userId,
      mem.id,
      { idempotencyKey: `w03-st-${randomUUID()}`, organizationRoleId: narrowRole.id },
      actorId,
      trustedInternalMaAuditReq,
    );
    await request(stationsApp.getHttpServer()).get(base(stationA)).set(...authHeader(reqUser)).expect(404);
    await request(stationsApp.getHttpServer()).get(base(stationB)).set(...authHeader(reqUser)).expect(200);
    const view = await roleOps.getMembershipRoleAccess(userId, mem.id);
    expect(view.permissions.effectiveStationIds).toEqual(expect.arrayContaining([stationB]));
    expect(view.permissions.effectiveStationIds).not.toEqual(expect.arrayContaining([stationA]));
  });

  it('W03 — unrelated organization session untouched across role downgrade in org A', async () => {
    const a = await seedBookingWriter();
    const orgB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgB,
        companyName: 'Org B isolated',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await ensureOrganizationProductEntitlement(prisma, orgB, ProductSlug.RENTAL, OrgProductStatus.ACTIVE);
    const memB = await prisma.organizationMembership.create({
      data: {
        userId: a.userId,
        organizationId: orgB,
        role: MembershipRole.WORKER,
        status: MembershipStatus.ACTIVE,
        permissions: { bookings: { read: true, write: true } },
      },
    });
    const memBBefore = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    const baseA = `/api/v1/organizations/${a.orgId}/bookings`;
    const baseB = `/api/v1/organizations/${orgB}/bookings`;
    const reqUserA = orgUser(a.orgId, a.userId);
    const reqUserB = orgUser(orgB, a.userId);
    await request(app.getHttpServer()).get(baseA).set(...authHeader(reqUserA)).expect(200);
    await request(app.getHttpServer()).get(baseB).set(...authHeader(reqUserB)).expect(200);
    const workerRole = await findOrgRole(prisma, a.orgId, MembershipRole.WORKER);
    const { trustedInternalMaAuditReq } = await import('./testing/usr-p3b1-pg.harness');
    await roleOps.changeMembershipRole(
      a.userId,
      a.mem.id,
      { idempotencyKey: `w03-unrel-${randomUUID()}`, organizationRoleId: workerRole!.id },
      a.actorId,
      trustedInternalMaAuditReq,
    );
    const memBAfter = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    expect(memBAfter.membershipVersion).toBe(memBBefore.membershipVersion);
    expect(memBAfter.organizationRoleId).toBe(memBBefore.organizationRoleId);
    expect(memBAfter.role).toBe(memBBefore.role);
    await request(app.getHttpServer()).get(baseB).set(...authHeader(reqUserB)).expect(200);
    const beforeWriteB = await request(app.getHttpServer())
      .post(baseB)
      .set(...authHeader(reqUserB))
      .send({ customerId: randomUUID(), vehicleId: randomUUID() });
    expect(beforeWriteB.status).not.toBe(403);
  });
});