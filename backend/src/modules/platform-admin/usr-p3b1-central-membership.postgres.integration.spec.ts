/**
 * USR-P3B.1 — central Master Admin membership mutations (PostgreSQL).
 *
 * RUN: USR_P3B1_CENTRAL_MEMBERSHIP_PG=1 DATABASE_URL=postgresql://...@127.0.0.1:5432/usr_p2_... \
 *   npx jest usr-p3b1-central-membership.postgres.integration.spec --runInBand
 */
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import {
  BusinessType,
  MembershipRole,
  MembershipStatus,
  InviteEmailOutboxStatus,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import {
  createUsrP3a3FirstLoginHttpApp,
  parseInviteTokenFromUrl,
  USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET,
} from '@modules/users/testing/usr-p3a3-first-login-http-pg.harness';
import type { UsrP3a3IdentityPgStack } from '@modules/users/testing/usr-p3a3-identity-pg-stack.helper';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  trustedInternalMaAuditReq,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';
import type { MasterSecurityMembershipService } from './master-security-membership.service';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 central membership (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let membershipOps: MasterSecurityMembershipService;
  let p3Stack: UsrP3a3IdentityPgStack;

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    const stack = createUsrP3b1MembershipStack(prisma);
    p3Stack = stack.stack;
    membershipOps = stack.membershipOps;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const req = trustedInternalMaAuditReq;

  it('M01 — direct assignment creates ACTIVE membership', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const idempotencyKey = `m01-${randomUUID()}`;
    const result = await membershipOps.assignMembership(
      targetId,
      {
        idempotencyKey,
        organizationId: orgId,
        membershipRole: MembershipRole.WORKER,
      },
      actorId,
      req,
    );
    expect(result.idempotentReplay).toBe(false);
    expect(result.status).toBe(MembershipStatus.ACTIVE);
    const row = await prisma.organizationMembership.findFirst({
      where: { userId: targetId, organizationId: orgId },
    });
    expect(row?.status).toBe(MembershipStatus.ACTIVE);
  });

  it('M03/M24 — same idempotency key replay returns stored result', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const idempotencyKey = `m24-${randomUUID()}`;
    const dto = {
      idempotencyKey,
      organizationId: orgId,
      membershipRole: MembershipRole.WORKER,
    };
    const first = await membershipOps.assignMembership(targetId, dto, actorId, req);
    const second = await membershipOps.assignMembership(targetId, dto, actorId, req);
    expect(second.idempotentReplay).toBe(true);
    expect(second.membershipId).toBe(first.membershipId);
    expect(second.securityOperationId).toBe(first.securityOperationId);
  });

  it('M14 — membershipId belonging to another user is rejected', async () => {
    const a = await seedOrgUser(prisma);
    const b = await seedOrgUser(prisma);
    const membership = await prisma.organizationMembership.create({
      data: {
        userId: b.targetId,
        organizationId: b.orgId,
        role: MembershipRole.WORKER,
        status: MembershipStatus.ACTIVE,
      },
    });
    await expect(
      membershipOps.suspendMembership(
        a.targetId,
        membership.id,
        { idempotencyKey: `m14-${randomUUID()}` },
        a.actorId,
        req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'MEMBERSHIP_USER_MISMATCH' },
    });
  });

  it('M19 — non-ACTIVE organization assignment denied', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma, {
      orgStatus: OrganizationStatus.SUSPENDED,
    });
    await expect(
      membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: `m19-${randomUUID()}`,
          organizationId: orgId,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'ORGANIZATION_NOT_ACTIVE' },
    });
  });

  it('R03/M03 — assign blocked for SUSPENDED membership (no silent reactivation)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const membership = await prisma.organizationMembership.create({
      data: {
        userId: targetId,
        organizationId: orgId,
        role: MembershipRole.WORKER,
        status: MembershipStatus.SUSPENDED,
      },
    });
    await expect(
      membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: `r03-suspend-${randomUUID()}`,
          organizationId: orgId,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'MEMBERSHIP_ASSIGN_BLOCKED' },
    });
    const after = await prisma.organizationMembership.findUnique({ where: { id: membership.id } });
    expect(after?.status).toBe(MembershipStatus.SUSPENDED);
  });

  it('R02 — invalid idempotency key rejected', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await expect(
      membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: 'short',
          organizationId: orgId,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'OPERATION_IDEMPOTENCY_KEY_INVALID' },
    });
  });

  it('R04/M21 — cannot remove last effective org admin', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await prisma.organizationMembership.create({
      data: {
        userId: targetId,
        organizationId: orgId,
        role: MembershipRole.ORG_ADMIN,
        status: MembershipStatus.ACTIVE,
      },
    });
    const membership = await prisma.organizationMembership.findFirstOrThrow({
      where: { userId: targetId, organizationId: orgId },
    });
    await expect(
      membershipOps.removeMembership(
        targetId,
        membership.id,
        { idempotencyKey: `r04-last-admin-${randomUUID()}` },
        actorId,
        req,
      ),
    ).rejects.toThrow();
    expect(
      await prisma.organizationMembership.findUnique({ where: { id: membership.id } }),
    ).toMatchObject({ status: MembershipStatus.ACTIVE });
  });

  it('F05 — direct assign canonical join notification after commit (no duplicate on replay)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `f05-notif-${randomUUID()}`;
    await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    const before = await prisma.activityLog.count({
      where: { organizationId: orgId, userId: targetId },
    });
    expect(before).toBeGreaterThanOrEqual(1);
    await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    expect(
      await prisma.activityLog.count({
        where: { organizationId: orgId, userId: targetId },
      }),
    ).toBe(before);
  });

  it('M02 — central invite creates invite + INVITED membership path', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const idempotencyKey = `m02-${randomUUID()}`;
    const result = await membershipOps.inviteMembership(
      targetId,
      { idempotencyKey, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    expect(result.inviteId).toBeTruthy();
    expect(result.status).toBe(MembershipStatus.INVITED);
  });

  it('F04 — existing identity invite acceptance via canonical HTTP endpoint', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email;
    const password = 'Central-Invite-Keep-Pass!';
    const hashBefore = await bcrypt.hash(password, 10);
    await prisma.user.update({ where: { id: targetId }, data: { passwordHash: hashBefore } });
    const inviteUrls: string[] = [];
    jest.spyOn(p3Stack.noopMail, 'sendOrganizationInvite').mockImplementation(async (payload) => {
      if (payload.inviteUrl) inviteUrls.push(payload.inviteUrl);
      return { sent: true, fallback: false };
    });
    const inviteResult = await membershipOps.inviteMembership(
      targetId,
      { idempotencyKey: `f04-invite-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    expect(inviteUrls.length).toBeGreaterThan(0);
    const jwtBackup = process.env.JWT_SECRET;
    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    try {
      const token = parseInviteTokenFromUrl(inviteUrls[inviteUrls.length - 1]!);
      const login = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);
      await request(loginCtx.app.getHttpServer())
        .post('/api/v1/invites/accept')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .send({ token, confirmed: true })
        .expect(201);
      const user = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
      expect(await bcrypt.compare(password, user.passwordHash!)).toBe(true);
      expect(user.email).toBe(email);
      expect(await prisma.user.count({ where: { email } })).toBe(1);
      const membership = await prisma.organizationMembership.findFirstOrThrow({
        where: { userId: targetId, organizationId: orgId },
      });
      expect(membership.status).toBe(MembershipStatus.ACTIVE);
      expect(membership.role).toBe(MembershipRole.WORKER);
      expect(inviteResult.inviteId).toBeTruthy();
    } finally {
      await loginCtx.app.close();
      process.env.JWT_SECRET = jwtBackup;
      jest.restoreAllMocks();
    }
  });

  it('F04 — invite delivery recovery after transport failure', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    let deliveryAttempts = 0;
    jest.spyOn(p3Stack.noopMail, 'sendOrganizationInvite').mockImplementation(async () => {
      deliveryAttempts += 1;
      if (deliveryAttempts === 1) {
        return { sent: false, fallback: false };
      }
      return { sent: true, fallback: false };
    });
    const result = await membershipOps.inviteMembership(
      targetId,
      { idempotencyKey: `f04-del-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    expect(result.inviteId).toBeTruthy();
    const outbox = await prisma.inviteEmailOutbox.findFirstOrThrow({ where: { inviteId: result.inviteId! } });
    expect(outbox.status).not.toBe(InviteEmailOutboxStatus.COMPLETED);
    await p3Stack.inviteService.ensureInviteDeliveryContinuity(orgId, result.inviteId!, actorId);
    const recovered = await prisma.inviteEmailOutbox.findFirstOrThrow({ where: { inviteId: result.inviteId! } });
    expect([InviteEmailOutboxStatus.COMPLETED, InviteEmailOutboxStatus.PROCESSING]).toContain(
      recovered.status,
    );
    if (recovered.status === InviteEmailOutboxStatus.PROCESSING) {
      await p3Stack.inviteDelivery.processOutboxIds([recovered.id]);
      const finalized = await prisma.inviteEmailOutbox.findUniqueOrThrow({ where: { id: recovered.id } });
      expect(finalized.status).toBe(InviteEmailOutboxStatus.COMPLETED);
    }
    expect(deliveryAttempts).toBeGreaterThanOrEqual(2);
    jest.restoreAllMocks();
  });

  it('C03 — assign denies INVITED bypass', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER, MembershipStatus.INVITED);
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: `c03-inv-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'MEMBERSHIP_INVITE_PENDING' } });
  });

  it('C03 — assign denies REACTIVATION_REQUIRED bypass', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(
      prisma,
      orgId,
      targetId,
      MembershipRole.WORKER,
      MembershipStatus.REACTIVATION_REQUIRED,
    );
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: `c03-react-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'MEMBERSHIP_REACTIVATION_REQUIRED' } });
  });

  it('C03 — assign denies REMOVED isolation', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER, MembershipStatus.REMOVED);
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: `c03-removed-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'MEMBERSHIP_REMOVED_ISOLATION' } });
  });

  it('suspend and reactivate scoped lifecycle', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const membership = await seedActiveMembership(prisma, orgId, targetId);
    const suspendKey = `suspend-${randomUUID()}`;
    const suspended = await membershipOps.suspendMembership(
      targetId,
      membership.id,
      { idempotencyKey: suspendKey },
      actorId,
      req,
    );
    expect(suspended.status).toBe(MembershipStatus.SUSPENDED);
    const reactivateKey = `reactivate-${randomUUID()}`;
    const active = await membershipOps.reactivateMembership(
      targetId,
      membership.id,
      { idempotencyKey: reactivateKey },
      actorId,
      req,
    );
    expect(active.status).toBe(MembershipStatus.ACTIVE);
    const row = await prisma.organizationMembership.findUnique({ where: { id: membership.id } });
    expect(row?.membershipVersion).toBeGreaterThan(membership.membershipVersion);
  });

  it('M23 — suspended global admin is not counted as effective org admin', async () => {
    const orgId = randomUUID();
    const suspendedAdminId = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'Admin count org',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await prisma.user.create({
      data: {
        id: suspendedAdminId,
        email: `suspended-admin-${suspendedAdminId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.SUSPENDED,
      },
    });
    await prisma.organizationMembership.create({
      data: {
        userId: suspendedAdminId,
        organizationId: orgId,
        role: MembershipRole.ORG_ADMIN,
        status: MembershipStatus.ACTIVE,
      },
    });
    const count = await countEffectiveOrgAdmins(prisma, orgId);
    expect(count).toBe(0);
  });
});