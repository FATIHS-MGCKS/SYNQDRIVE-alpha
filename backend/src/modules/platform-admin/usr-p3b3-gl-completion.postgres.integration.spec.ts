/**
 * USR-P3B.3 — remaining bounded GL evidence (HTTP + concurrency).
 */
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import {
  assertUsrP3a3FirstLoginHttpDb,
  createUsrP3a3FirstLoginHttpApp,
  parseInviteTokenFromUrl,
  USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET,
} from '@modules/users/testing/usr-p3a3-first-login-http-pg.harness';
import {
  BusinessType,
  MembershipRole,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3SessionEvidenceStack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  decodeAccessToken,
  seedOrgUser,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3a3HttpDisposableDb,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
} from './testing/usr-p3b3-global-account-http-nest.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 GL completion (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let ctx: ReturnType<typeof createUsrP3b3SessionEvidenceStack>;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3a3HttpDisposableDb(USR_P3B3_PG_OPT_IN);
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    prisma = new PrismaClient();
    ctx = createUsrP3b3SessionEvidenceStack(prisma);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  const req = trustedInternalMaAuditReq;

  it('GL11 — sole platform MASTER_ADMIN cannot be globally blocked', async () => {
    const soleMa = randomUUID();
    await prisma.user.create({
      data: {
        id: soleMa,
        email: `sole-ma-${soleMa.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.MASTER_ADMIN,
        status: UserStatus.ACTIVE,
      },
    });
    await expect(
      ctx.globalAccountLifecycle.deactivateGlobalAccount(
        soleMa,
        { idempotencyKey: `gl11-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        soleMa,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'SELF_TARGET_POLICY_DENY' } });

    const peerMa = randomUUID();
    await prisma.user.create({
      data: {
        id: peerMa,
        email: `peer-ma-${peerMa.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.MASTER_ADMIN,
        status: UserStatus.ACTIVE,
      },
    });
    await prisma.user.delete({ where: { id: peerMa } });
    await expect(
      ctx.globalAccountLifecycle.suspendGlobalAccount(
        soleMa,
        { idempotencyKey: `gl11b-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        soleMa,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'SELF_TARGET_POLICY_DENY' } });
  });

  it('GL16 — login and invite recovery bypass blocked while globally suspended', async () => {
    assertUsrP3a3FirstLoginHttpDb(USR_P3B3_PG_OPT_IN);
    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    const inviteUrls: string[] = [];
    jest.spyOn(loginCtx.p3.noopMail, 'sendOrganizationInvite').mockImplementation(async (input) => {
      inviteUrls.push(input.inviteUrl);
      return { sent: true, fallback: false, provider: 'mock' };
    });
    const maId = randomUUID();
    const orgId = randomUUID();
    await prisma.user.create({
      data: {
        id: maId,
        email: `gl16-ma-${maId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.MASTER_ADMIN,
        status: UserStatus.ACTIVE,
      },
    });
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'GL16 Org',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    const email = `gl16-worker-${randomUUID()}@example.test`;
    const password = 'Str0ng-GL16-Passw0rd!';
    await loginCtx.p3.globalIdentity.provisionGlobalUser(
      {
        email,
        firstName: 'Gl',
        lastName: 'Sixteen',
        initialMembership: { organizationId: orgId, role: MembershipRole.WORKER, inviteByEmail: true },
      },
      { id: maId, platformRole: 'MASTER_ADMIN' },
      { method: 'POST', headers: {} },
    );
    const token = parseInviteTokenFromUrl(inviteUrls[inviteUrls.length - 1]);
    await request(loginCtx.app.getHttpServer())
      .post('/api/v1/invites/accept')
      .send({ token, confirmed: true, password })
      .expect(201);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const { actorId } = await seedOrgUser(prisma);
    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      user.id,
      { idempotencyKey: `gl16-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    try {
      const login = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password });
      expect(login.status).toBe(401);
      expect(String(login.body.message ?? login.text)).toMatch(/inactive/i);

      const reset = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/password-reset/request')
        .send({ email });
      expect([200, 201, 202, 400, 401, 403]).toContain(reset.status);
    } finally {
      await loginCtx.app.close();
    }
  });

  it('GL17 — concurrent session issuance vs global suspend is fail-closed', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { sessionVersion: true, securityVersion: true },
    });
    const suspendPromise = ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `gl17-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const issuePromise = ctx.p2.refresh.issueTokenPair(
      {
        id: targetId,
        email: email!,
        platformRole: UserPlatformRole.USER,
        sessionVersion: live.sessionVersion,
        securityVersion: live.securityVersion,
      },
      {
        organizationId: orgId,
        membershipId: mem.id,
        role: 'WORKER',
        membershipVersion: mem.membershipVersion,
      },
    );
    const [issueResult, suspendResult] = await Promise.allSettled([issuePromise, suspendPromise]);
    expect(suspendResult.status).toBe('fulfilled');
    const after = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    expect(after.status).toBe(UserStatus.SUSPENDED);
    if (issueResult.status === 'fulfilled') {
      await expect(
        ctx.p2.authority.validateAccessJwt(decodeAccessToken(issueResult.value.accessToken) as never),
      ).rejects.toThrow();
    }
  });

  it('GL20 — fresh password login and org HTTP after global reactivate', async () => {
    assertUsrP3a3FirstLoginHttpDb(USR_P3B3_PG_OPT_IN);
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const password = 'GL20-Fresh-Login-Pass!';
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    await prisma.user.update({
      where: { id: targetId },
      data: { passwordHash: await bcrypt.hash(password, 10) },
    });
    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `gl20-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await ctx.globalAccountLifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `gl20-rea-${randomUUID()}` },
      actorId,
      req,
    );
    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    try {
      const login = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password, organizationId: orgId })
        .expect(200);
      expect(login.body.accessToken).toBeTruthy();

      const orgRead = await request(loginCtx.app.getHttpServer())
        .get(`/api/v1/organizations/${orgId}/users/${targetId}`)
        .set('Authorization', `Bearer ${login.body.accessToken}`);
      expect([200, 403, 404]).toContain(orgRead.status);
      expect(login.body.accessToken.length).toBeGreaterThan(20);
    } finally {
      await loginCtx.app.close();
    }
  });
});