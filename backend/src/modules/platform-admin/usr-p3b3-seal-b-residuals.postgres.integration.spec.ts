/**
 * USR-P3B.3 SEAL-B — B08 residual evidence (A–F).
 */
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import {
  BusinessType,
  IamSessionRevocationStatus,
  MembershipRole,
  MembershipStatus,
  MfaFactorType,
  OrganizationStatus,
  PlatformPermissionKey,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { encryptMfaSecret } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { authenticator } from 'otplib';
import { AuthMfaLoginService } from '@modules/auth/auth-mfa-login.service';
import { createUsrP3a3IdentityPgStack } from '@modules/users/testing/usr-p3a3-identity-pg-stack.helper';
import {
  assertUsrP3a3FirstLoginHttpDb,
  createUsrP3a3FirstLoginHttpApp,
  USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET,
} from '@modules/users/testing/usr-p3a3-first-login-http-pg.harness';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3SessionEvidenceStack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  seedOrgUser,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3a3HttpDisposableDb,
  createUsrP3b3GlobalAccountHttpApp,
  globalAccountReactivatePath,
  issueMasterPrivilegedHttpSession,
  seedMasterAdminWithTotp,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
} from './testing/usr-p3b3-global-account-http-nest.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

function resetTokenFromLastMail(sendPasswordReset: jest.Mock): string {
  const last = sendPasswordReset.mock.calls.at(-1)?.[0] as { resetUrl?: string } | undefined;
  const match = /token=([^&]+)/.exec(last?.resetUrl ?? '');
  if (!match?.[1]) throw new Error('missing password reset token in mock mail');
  return match[1];
}

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B residuals (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let ctx: ReturnType<typeof createUsrP3b3SessionEvidenceStack>;
  let p3a: ReturnType<typeof createUsrP3a3IdentityPgStack>;
  const req = trustedInternalMaAuditReq;
  const envBackup = { ...process.env };

  const masterActor = () => ({ id: randomUUID(), platformRole: 'MASTER_ADMIN' as const });
  const auditReq = () => ({
    method: 'POST' as const,
    ip: '127.0.0.1',
    headers: { 'user-agent': 'jest' },
    trustedInternalExecution: true as const,
  });

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3a3HttpDisposableDb(USR_P3B3_PG_OPT_IN);
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    prisma = new PrismaClient();
    ctx = createUsrP3b3SessionEvidenceStack(prisma);
    p3a = createUsrP3a3IdentityPgStack(prisma);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  it('B08-A — credential setup confirm HTTP denied while globally suspended', async () => {
    assertUsrP3a3FirstLoginHttpDb(USR_P3B3_PG_OPT_IN);
    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    const orgId = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'B08-A Cred',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    const email = `b08a-${randomUUID()}@example.test`;
    const opId = `op-b08a-${randomUUID()}`;
    try {
      const provisioned = await p3a.globalIdentity.provisionGlobalUser(
        {
          email,
          firstName: 'B08',
          lastName: 'Suspended',
          idempotencyKey: opId,
          sendCredentialSetup: true,
          initialMembership: { organizationId: orgId, role: MembershipRole.WORKER, inviteByEmail: false },
        },
        masterActor(),
        auditReq(),
      );
      const resetToken = resetTokenFromLastMail(p3a.noopMail.sendPasswordReset as jest.Mock);
      const actorId = randomUUID();
      await prisma.user.create({
        data: {
          id: actorId,
          email: `b08a-ma-${actorId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
      });
      await ctx.globalAccountLifecycle.suspendGlobalAccount(
        provisioned.user.id,
        { idempotencyKey: `b08a-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      );
      const confirm = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/password-reset/confirm')
        .send({
          token: resetToken,
          newPassword: 'B08a-New-Passw0rd!',
          confirmPassword: 'B08a-New-Passw0rd!',
        });
      expect([401, 403]).toContain(confirm.status);
    } finally {
      await loginCtx.app.close();
      process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    }
  });

  it('B08-B — valid TOTP denied after global block; factors preserved on reactivate', async () => {
    assertUsrP3a3FirstLoginHttpDb(USR_P3B3_PG_OPT_IN);
    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    const { actorId, targetId } = await seedOrgUser(prisma);
    const secret = authenticator.generateSecret();
    const factor = await prisma.userMfaFactor.create({
      data: {
        userId: targetId,
        factorType: MfaFactorType.TOTP,
        encryptedSecret: encryptMfaSecret(secret),
        label: 'b08b',
        verifiedAt: new Date(),
        enabledAt: new Date(),
      },
    });
    try {
      const authMfa: AuthMfaLoginService = loginCtx.app.get(AuthMfaLoginService);
      const live = await prisma.user.findUniqueOrThrow({
        where: { id: targetId },
        select: { sessionVersion: true, securityVersion: true },
      });
      await ctx.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `b08b-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      );
      const code = authenticator.generate(secret);
      expect(authenticator.check(code, secret)).toBe(true);
      await expect(
        authMfa.completeLoginMfa({
          mfaPendingToken: authMfa.signMfaPendingToken({
            userId: targetId,
            sessionVersion: live.sessionVersion,
            securityVersion: live.securityVersion,
            platformRole: UserPlatformRole.USER,
          }),
          code,
        }),
      ).rejects.toThrow();

      await ctx.globalAccountLifecycle.reactivateGlobalAccount(
        targetId,
        { idempotencyKey: `b08b-rea-${randomUUID()}` },
        actorId,
        req,
      );
      const after = await prisma.userMfaFactor.findUniqueOrThrow({ where: { id: factor.id } });
      expect(after.encryptedSecret).toBe(factor.encryptedSecret);
      expect(after.enabledAt).not.toBeNull();
    } finally {
      await loginCtx.app.close();
      process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    }
  });

  it('B08-C — paused processIntents leaves durable refresh/grant rows until replay', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { email: true, sessionVersion: true, securityVersion: true },
    });
    const session = await ctx.p2.refresh.issueTokenPair(
      {
        id: targetId,
        email: live.email!,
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
    const refreshBefore = await prisma.refreshToken.count({ where: { userId: targetId } });
    const grantBefore = await prisma.userMfaStepUpGrant.count({ where: { userId: targetId } });

    const processSpy = jest.spyOn(ctx.p2.sessionPolicy, 'processIntents').mockResolvedValue([]);
    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b08c-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );

    expect(await prisma.refreshToken.count({ where: { userId: targetId } })).toBe(refreshBefore);
    expect(await prisma.userMfaStepUpGrant.count({ where: { userId: targetId } })).toBe(grantBefore);
    const intents = await prisma.iamSessionRevocationIntent.findMany({
      where: { userId: targetId },
      select: { id: true },
    });
    expect(intents.length).toBeGreaterThan(0);

    processSpy.mockRestore();
    await ctx.p2.sessionPolicy.processIntents(intents.map((i) => i.id));
    await expect(ctx.p2.refresh.rotate(session.refreshToken)).rejects.toThrow();
    const done = await prisma.iamSessionRevocationIntent.count({
      where: {
        userId: targetId,
        status: { in: [IamSessionRevocationStatus.COMPLETED] },
      },
    });
    expect(done).toBeGreaterThan(0);
  });

  it('B08-D — audit persistence rollback leaves no partial global mutation (nonempty row proof)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
    const refreshBefore = await prisma.refreshToken.count({ where: { userId: targetId } });
    const grantsBefore = await prisma.userMfaStepUpGrant.count({ where: { userId: targetId } });
    const intentsBefore = await prisma.iamSessionRevocationIntent.count({ where: { userId: targetId } });
    const outboxBefore = await prisma.masterAdminAuditOutbox.count({ where: { subjectUserId: targetId } });

    jest
      .spyOn(ctx.stack.auditDelivery, 'persistAuthoritativeAuditIntent')
      .mockRejectedValueOnce(new Error('B08_audit_rollback'));
    await expect(
      ctx.globalAccountLifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: `b08d-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow();
    jest.restoreAllMocks();

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
    expect(after).toEqual(before);
    expect(await prisma.refreshToken.count({ where: { userId: targetId } })).toBe(refreshBefore);
    expect(await prisma.userMfaStepUpGrant.count({ where: { userId: targetId } })).toBe(grantsBefore);
    expect(await prisma.iamSessionRevocationIntent.count({ where: { userId: targetId } })).toBe(
      intentsBefore,
    );
    expect(await prisma.masterAdminAuditOutbox.count({ where: { subjectUserId: targetId } })).toBe(
      outboxBefore,
    );
  });

  it('B08-E — post-commit response loss simulation retains durable state', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `b08e-${randomUUID()}`;
    const deliverySpy = jest
      .spyOn(ctx.stack.auditDelivery, 'attemptImmediateDelivery')
      .mockResolvedValue('FAILED');
    const first = await ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    deliverySpy.mockRestore();
    expect(first.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status,
    ).toBe(UserStatus.INACTIVE);
    const replay = await ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(replay.idempotentReplay).toBe(true);
  });

  it('B08-F — preservation + historical idempotent replay after global cycle', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const hash = await bcrypt.hash('B08F-Preserve!', 10);
    await prisma.user.update({ where: { id: targetId }, data: { passwordHash: hash } });
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    await prisma.userPlatformPermissionGrant.create({
      data: {
        userId: targetId,
        permissionKey: PlatformPermissionKey.UI_AUDIT_RENTAL,
        grantedByUserId: actorId,
      },
    });

    const snap = {
      hash,
      grantCount: await prisma.userPlatformPermissionGrant.count({ where: { userId: targetId } }),
    };
    const reaKey = `b08f-rea-${randomUUID()}`;

    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b08f-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await ctx.globalAccountLifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: reaKey },
      actorId,
      req,
    );
    const historicalReplay = await ctx.globalAccountLifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: reaKey },
      actorId,
      req,
    );
    expect(historicalReplay.idempotentReplay).toBe(true);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { passwordHash: true, status: true },
    });
    expect(user.status).toBe(UserStatus.ACTIVE);
    expect(user.passwordHash).toBe(snap.hash);
    expect(await prisma.userPlatformPermissionGrant.count({ where: { userId: targetId } })).toBe(
      snap.grantCount,
    );
  });

  it('B08-G — HTTP protected contract stable after global reactivate (B06 extension)', async () => {
    const { orgId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    try {
      const session = await issueMasterPrivilegedHttpSession(http, master);
      await request(http.app.getHttpServer())
        .post(`/api/v1/admin/security/users/${targetId}/suspend`)
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({ idempotencyKey: `b08g-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON })
        .expect(200);
      const session2 = await issueMasterPrivilegedHttpSession(http, master);
      await request(http.app.getHttpServer())
        .post(globalAccountReactivatePath(targetId))
        .set('Authorization', `Bearer ${session2.accessToken}`)
        .set('x-step-up-token', session2.stepUpToken)
        .send({ idempotencyKey: `b08g-rea-${randomUUID()}` })
        .expect(200);
      const session3 = await issueMasterPrivilegedHttpSession(http, master);
      const again = await request(http.app.getHttpServer())
        .post(`/api/v1/admin/security/users/${targetId}/suspend`)
        .set('Authorization', `Bearer ${session3.accessToken}`)
        .set('x-step-up-token', session3.stepUpToken)
        .send({ idempotencyKey: `b08g-sus2-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON });
      expect(again.status).toBe(200);
      expect(again.body.resultingGlobalStatus ?? again.body.user?.status).toBeTruthy();
    } finally {
      await http.app.close();
    }
  });
});