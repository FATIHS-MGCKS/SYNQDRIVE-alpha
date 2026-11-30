/**
 * F02 — authenticated protected HTTP runtime proof (PostgreSQL).
 */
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
import {
  createUsrP3b2ProtectedBookingsHttpApp,
  createUsrP3b2ProtectedStationsHttpApp,
} from './testing/usr-p3b2-protected-http-nest.harness';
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

function bearer(accessToken: string): [string, string] {
  return ['Authorization', `Bearer ${accessToken}`];
}

(run ? describe : describe.skip)('USR-P3B.2 protected HTTP runtime (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let app: INestApplication;
  let stationsApp: INestApplication;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleService: ReturnType<typeof createUsrP3b2Stack>['roleService'];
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
    refresh = stack.p2.refresh;
    authority = stack.p2.authority;
    app = await createUsrP3b2ProtectedBookingsHttpApp(prisma, authority);
    stationsApp = await createUsrP3b2ProtectedStationsHttpApp(prisma, authority);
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

  it('F02 — bearer JWT before/after central role downgrade', async () => {
    const { orgId, userId, mem, actorId, session } = await seedBookingWriter();
    const base = `/api/v1/organizations/${orgId}/bookings`;
    await request(app.getHttpServer())
      .get(base)
      .set(...bearer(session.accessToken))
      .expect(200);
    const beforeWrite = await request(app.getHttpServer())
      .post(base)
      .set(...bearer(session.accessToken))
      .send({ customerId: randomUUID(), vehicleId: randomUUID() });
    expect(beforeWrite.status).not.toBe(403);
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const { trustedInternalMaAuditReq } = await import('./testing/usr-p3b1-pg.harness');
    await roleOps.changeMembershipRole(
      userId,
      mem.id,
      {
        idempotencyKey: `f02-down-${randomUUID()}`,
        organizationRoleId: workerRole!.id,
      },
      actorId,
      trustedInternalMaAuditReq,
    );
    await expect(
      authority.validateAccessJwt(
        (await import('./testing/usr-p3b1-pg.harness')).decodeAccessToken(session.accessToken) as never,
      ),
    ).rejects.toThrow();
    await expect(refresh.rotate(session.refreshToken)).rejects.toThrow(/no longer valid/i);
    await request(app.getHttpServer())
      .get(base)
      .set(...bearer(session.accessToken))
      .expect(401);
    const updated = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    const fresh = await issueOrgBoundSession(refresh, {
      userId,
      email: `bw-${userId.slice(0, 8)}@test.local`,
      organizationId: orgId,
      membershipId: mem.id,
      membershipVersion: updated.membershipVersion,
      role: MembershipRole.WORKER,
    });
    await request(app.getHttpServer())
      .post(base)
      .set(...bearer(fresh.accessToken))
      .send({ customerId: randomUUID(), vehicleId: randomUUID() })
      .expect(403);
    await request(app.getHttpServer())
      .get(base)
      .set(...bearer(fresh.accessToken))
      .expect(200);
    const view = await roleOps.getMembershipRoleAccess(userId, mem.id);
    expect(view.permissions.effective?.bookings?.write).not.toBe(true);
    expect(view.permissions.effective?.bookings?.read).toBe(true);
  });

  it('F02 — station scope via bearer JWT', async () => {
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
    const session = await issueOrgBoundSession(refresh, {
      userId,
      email: `st-${userId.slice(0, 8)}@test.local`,
      organizationId: orgId,
      membershipId: mem.id,
      membershipVersion: mem.membershipVersion,
      role: MembershipRole.WORKER,
    });
    const base = (id: string) => `/api/v1/organizations/${orgId}/stations/${id}`;
    await request(stationsApp.getHttpServer())
      .get(base(stationA))
      .set(...bearer(session.accessToken))
      .expect(200);
    await request(stationsApp.getHttpServer())
      .get(base(stationB))
      .set(...bearer(session.accessToken))
      .expect(200);
    const { trustedInternalMaAuditReq } = await import('./testing/usr-p3b1-pg.harness');
    await roleOps.changeMembershipRole(
      userId,
      mem.id,
      { idempotencyKey: `f02-st-${randomUUID()}`, organizationRoleId: narrowRole.id },
      actorId,
      trustedInternalMaAuditReq,
    );
    const updated = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    const fresh = await issueOrgBoundSession(refresh, {
      userId,
      email: `st-${userId.slice(0, 8)}@test.local`,
      organizationId: orgId,
      membershipId: mem.id,
      membershipVersion: updated.membershipVersion,
      role: MembershipRole.WORKER,
    });
    await request(stationsApp.getHttpServer())
      .get(base(stationA))
      .set(...bearer(fresh.accessToken))
      .expect(404);
    await request(stationsApp.getHttpServer())
      .get(base(stationB))
      .set(...bearer(fresh.accessToken))
      .expect(200);
  });

  it('F02 — unrelated org bearer session preserved across org A downgrade', async () => {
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
    const sessionB = await issueOrgBoundSession(refresh, {
      userId: a.userId,
      email: `bw-${a.userId.slice(0, 8)}@test.local`,
      organizationId: orgB,
      membershipId: memB.id,
      membershipVersion: memB.membershipVersion,
      role: MembershipRole.WORKER,
    });
    const memBBefore = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    const baseA = `/api/v1/organizations/${a.orgId}/bookings`;
    const baseB = `/api/v1/organizations/${orgB}/bookings`;
    await request(app.getHttpServer()).get(baseA).set(...bearer(a.session.accessToken)).expect(200);
    await request(app.getHttpServer()).get(baseB).set(...bearer(sessionB.accessToken)).expect(200);
    const workerRole = await findOrgRole(prisma, a.orgId, MembershipRole.WORKER);
    const { trustedInternalMaAuditReq } = await import('./testing/usr-p3b1-pg.harness');
    await roleOps.changeMembershipRole(
      a.userId,
      a.mem.id,
      { idempotencyKey: `f02-unrel-${randomUUID()}`, organizationRoleId: workerRole!.id },
      a.actorId,
      trustedInternalMaAuditReq,
    );
    const memBAfter = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    expect(memBAfter.membershipVersion).toBe(memBBefore.membershipVersion);
    expect(memBAfter.organizationRoleId).toBe(memBBefore.organizationRoleId);
    await request(app.getHttpServer()).get(baseB).set(...bearer(sessionB.accessToken)).expect(200);
    const writeB = await request(app.getHttpServer())
      .post(baseB)
      .set(...bearer(sessionB.accessToken))
      .send({ customerId: randomUUID(), vehicleId: randomUUID() });
    expect(writeB.status).not.toBe(403);
  });
});