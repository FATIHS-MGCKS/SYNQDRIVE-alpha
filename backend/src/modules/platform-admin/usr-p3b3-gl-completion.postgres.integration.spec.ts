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
import { AuthMfaLoginService } from '@modules/auth/auth-mfa-login.service';
import {
  BusinessType,
  MembershipRole,
  MembershipStatus,
  MfaFactorType,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { encryptMfaSecret } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { authenticator } from 'otplib';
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

  async function expectProtectedOrgUserRead(
    app: Awaited<ReturnType<typeof createUsrP3a3FirstLoginHttpApp>>['app'],
    orgId: string,
    userId: string,
    bearer: string,
  ) {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/users/${userId}`)
      .set('Authorization', `Bearer ${bearer}`);
    expect(res.status).toBe(200);
    expect(res.body.userId ?? res.body.id).toBe(userId);
  }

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

  it.each([
    ['SUSPENDED', 'suspend'] as const,
    ['INACTIVE', 'deactivate'] as const,
  ])('GL16 — blocked recovery paths while globally %s', async (_statusLabel, mode) => {
    assertUsrP3a3FirstLoginHttpDb(USR_P3B3_PG_OPT_IN);
    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    const inviteUrls: string[] = [];
    const resetUrls: string[] = [];
    jest.spyOn(loginCtx.p3.noopMail, 'sendOrganizationInvite').mockImplementation(async (input) => {
      inviteUrls.push(input.inviteUrl);
      return { sent: true, fallback: false, provider: 'mock' };
    });
    jest.spyOn(loginCtx.p3.noopMail, 'sendPasswordReset').mockImplementation(async (input) => {
      const match = /token=([^&]+)/.exec(input.resetUrl ?? '');
      if (match?.[1]) resetUrls.push(match[1]);
      return { sent: true, fallback: false };
    });
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const orgB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgB,
        companyName: 'GL16 Org B',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    const gl16OtherAdminId = randomUUID();
    await prisma.user.create({
      data: {
        id: gl16OtherAdminId,
        email: `gl16-admin-${gl16OtherAdminId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await seedActiveMembership(prisma, orgId, gl16OtherAdminId, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgB, targetId, MembershipRole.WORKER);
    const password = 'Str0ng-GL16-Passw0rd!';
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    await prisma.user.update({
      where: { id: targetId },
      data: { passwordHash: await bcrypt.hash(password, 10) },
    });

    const authMfa = loginCtx.app.get(AuthMfaLoginService);
    const targetLiveForMfa = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { id: true, platformRole: true, sessionVersion: true, securityVersion: true },
    });
    await prisma.userMfaFactor.create({
      data: {
        userId: targetId,
        factorType: MfaFactorType.TOTP,
        encryptedSecret: encryptMfaSecret(authenticator.generateSecret()),
        label: 'gl16-target-totp',
        verifiedAt: new Date(),
        enabledAt: new Date(),
      },
    });
    await prisma.user.update({
      where: { id: targetId },
      data: { platformRole: UserPlatformRole.MASTER_ADMIN },
    });
    const refreshedTarget = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { id: true, platformRole: true, sessionVersion: true, securityVersion: true },
    });
    const mfaGate = await authMfa.evaluateMasterAdminLoginGate(refreshedTarget);
    if (mfaGate.kind !== 'mfa_required') {
      throw new Error('expected MFA pending gate for GL16');
    }
    const mfaPendingToken = mfaGate.mfaPendingToken;
    await prisma.user.update({
      where: { id: targetId },
      data: { platformRole: targetLiveForMfa.platformRole },
    });

    const orgC = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgC,
        companyName: 'GL16 Invite Org',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    jest.spyOn(ctx.stack.noopMail, 'sendOrganizationInvite').mockImplementation(async (input) => {
      inviteUrls.push(input.inviteUrl);
      return { sent: true, fallback: false };
    });
    await ctx.stack.inviteService.createInvite(
      orgC,
      { email, membershipRole: MembershipRole.WORKER },
      actorId,
      { id: actorId, platformRole: 'MASTER_ADMIN' },
    );
    const pendingInviteToken = parseInviteTokenFromUrl(inviteUrls[inviteUrls.length - 1]!);

    const resetReq = await request(loginCtx.app.getHttpServer())
      .post('/api/v1/auth/password-reset/request')
      .send({ email });
    expect([200, 201, 202]).toContain(resetReq.status);
    const passwordResetToken = resetUrls[resetUrls.length - 1];

    const preBlockLogin = await request(loginCtx.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, organizationId: orgId })
      .expect(200);

    if (mode === 'suspend') {
      await ctx.globalAccountLifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: `gl16-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      );
    } else {
      await ctx.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `gl16-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      );
    }
  const blockedStatus = mode === 'suspend' ? UserStatus.SUSPENDED : UserStatus.INACTIVE;
    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
      blockedStatus,
    );

    try {
      const login = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password, organizationId: orgId });
      expect(login.status).toBe(401);
      expect(String(login.body.message ?? login.text)).toMatch(/inactive/i);

      const mfaComplete = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/login/mfa')
        .send({
          mfaPendingToken,
          code: '000000',
        });
      expect(mfaComplete.status).toBe(401);

      const resetConfirm = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/password-reset/confirm')
        .send({
          token: passwordResetToken,
          newPassword: 'New-GL16-After-Block!',
          confirmPassword: 'New-GL16-After-Block!',
        });
      expect(resetConfirm.status).toBe(401);

      const inviteAccept = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/invites/accept')
        .send({ token: pendingInviteToken, confirmed: true, password: 'Invite-After-Block!' });
      expect([401, 403]).toContain(inviteAccept.status);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status,
      ).toBe(blockedStatus);

      const switchOrg = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/switch-organization')
        .set('Authorization', `Bearer ${preBlockLogin.body.accessToken}`)
        .send({ organizationId: orgB });
      expect(switchOrg.status).toBe(401);

      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status,
      ).toBe(blockedStatus);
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

  it.each([
    ['suspend', UserStatus.SUSPENDED] as const,
    ['deactivate', UserStatus.INACTIVE] as const,
  ])('GL20 — positive org HTTP authorization after global %s and reactivate', async (mode, blockedStatus) => {
    assertUsrP3a3FirstLoginHttpDb(USR_P3B3_PG_OPT_IN);
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const otherAdminId = randomUUID();
    await prisma.user.create({
      data: {
        id: otherAdminId,
        email: `gl20-admin-${otherAdminId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await seedActiveMembership(prisma, orgId, otherAdminId, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.ORG_ADMIN);
    const password = 'GL20-Fresh-Login-Pass!';
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    await prisma.user.update({
      where: { id: targetId },
      data: { passwordHash: await bcrypt.hash(password, 10) },
    });

    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    try {
      const preBlock = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password, organizationId: orgId })
        .expect(200);
      await expectProtectedOrgUserRead(loginCtx.app, orgId, targetId, preBlock.body.accessToken);

      if (mode === 'suspend') {
        await ctx.globalAccountLifecycle.suspendGlobalAccount(
          targetId,
          { idempotencyKey: `gl20-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
          actorId,
          req,
        );
      } else {
        await ctx.globalAccountLifecycle.deactivateGlobalAccount(
          targetId,
          { idempotencyKey: `gl20-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
          actorId,
          req,
        );
      }
      expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
        blockedStatus,
      );

      const deniedRead = await request(loginCtx.app.getHttpServer())
        .get(`/api/v1/organizations/${orgId}/users/${targetId}`)
        .set('Authorization', `Bearer ${preBlock.body.accessToken}`);
      expect(deniedRead.status).toBe(401);

      const deniedRefresh = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: preBlock.body.refreshToken });
      expect(deniedRefresh.status).toBe(401);

      await ctx.globalAccountLifecycle.reactivateGlobalAccount(
        targetId,
        { idempotencyKey: `gl20-rea-${randomUUID()}` },
        actorId,
        req,
      );

      const stillDeniedRead = await request(loginCtx.app.getHttpServer())
        .get(`/api/v1/organizations/${orgId}/users/${targetId}`)
        .set('Authorization', `Bearer ${preBlock.body.accessToken}`);
      expect(stillDeniedRead.status).toBe(401);

      const stillDeniedRefresh = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: preBlock.body.refreshToken });
      expect(stillDeniedRefresh.status).toBe(401);

      const freshLogin = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password, organizationId: orgId })
        .expect(200);
      await expectProtectedOrgUserRead(loginCtx.app, orgId, targetId, freshLogin.body.accessToken);
    } finally {
      await loginCtx.app.close();
    }
  });
});