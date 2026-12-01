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
import { encryptMfaSecret, hashStepUpToken } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { ASSURANCE_LEVEL_MFA } from '@shared/auth/auth-session-claims.types';
import { authenticator } from 'otplib';
import { AuthMfaLoginService } from '@modules/auth/auth-mfa-login.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';
import { decodeAccessToken } from './testing/usr-p3b3-pg.harness';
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
  let stepUp: IamMfaStepUpService;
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
    stepUp = new IamMfaStepUpService(prisma as never);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  it.each([['SUSPENDED', GOVERNED_SUSPEND_REASON] as const, ['INACTIVE', GOVERNED_DEACTIVATE_REASON] as const])(
    'B08-A — credential setup confirm HTTP denied while globally %s',
    async (blockedLabel, reason) => {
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
      const blockFn =
        blockedLabel === 'SUSPENDED'
          ? () =>
              ctx.globalAccountLifecycle.suspendGlobalAccount(
                provisioned.user.id,
                { idempotencyKey: `b08a-${blockedLabel}-${randomUUID()}`, reason },
                actorId,
                req,
              )
          : () =>
              ctx.globalAccountLifecycle.deactivateGlobalAccount(
                provisioned.user.id,
                { idempotencyKey: `b08a-${blockedLabel}-${randomUUID()}`, reason },
                actorId,
                req,
              );
      await blockFn();
      const blocked = await prisma.user.findUniqueOrThrow({
        where: { id: provisioned.user.id },
        select: { status: true, passwordHash: true },
      });
      expect(blocked.status).toBe(blockedLabel === 'SUSPENDED' ? UserStatus.SUSPENDED : UserStatus.INACTIVE);
      const confirm = await request(loginCtx.app.getHttpServer())
        .post('/api/v1/auth/password-reset/confirm')
        .send({
          token: resetToken,
          newPassword: 'B08a-New-Passw0rd!',
          confirmPassword: 'B08a-New-Passw0rd!',
        });
      expect([401, 403]).toContain(confirm.status);
      const after = await prisma.user.findUniqueOrThrow({
        where: { id: provisioned.user.id },
        select: { status: true, passwordHash: true },
      });
      expect(after).toEqual(blocked);
    } finally {
      await loginCtx.app.close();
      process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    }
  },
  );

  it('B08-B — valid MFA pending + TOTP denied after global block; factors preserved on reactivate', async () => {
    assertUsrP3a3FirstLoginHttpDb(USR_P3B3_PG_OPT_IN);
    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const password = 'B08b-Login-Passw0rd!';
    const secret = authenticator.generateSecret();
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    await prisma.user.update({
      where: { id: targetId },
      data: { passwordHash: await bcrypt.hash(password, 10) },
    });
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
      const liveBefore = await prisma.user.findUniqueOrThrow({
        where: { id: targetId },
        select: {
          status: true,
          securityVersion: true,
          sessionVersion: true,
          platformRole: true,
        },
      });
      const pending = authMfa.signMfaPendingToken({
        userId: targetId,
        sessionVersion: liveBefore.sessionVersion,
        securityVersion: liveBefore.securityVersion,
        platformRole: liveBefore.platformRole,
      });
      await ctx.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `b08b-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      );
      const liveAfter = await prisma.user.findUniqueOrThrow({
        where: { id: targetId },
        select: { status: true, securityVersion: true, sessionVersion: true },
      });
      expect(liveAfter.status).toBe(UserStatus.INACTIVE);
      expect(liveAfter.securityVersion).toBeGreaterThan(liveBefore.securityVersion);
      const code = authenticator.generate(secret);
      expect(authenticator.check(code, secret)).toBe(true);
      await expect(authMfa.completeLoginMfa({ mfaPendingToken: pending, code })).rejects.toThrow();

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

  it('B08-C — authoritative invalidation before deferred processIntents (refresh + grant)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { email: true, sessionVersion: true, securityVersion: true, status: true },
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
    const decoded = decodeAccessToken(session.accessToken);
    const binding = {
      tokenFamily: String(decoded.tokenFamily ?? ''),
      organizationId: orgId,
      membershipId: mem.id,
      sessionVersion: live.sessionVersion,
      securityVersion: live.securityVersion,
      membershipVersion: mem.membershipVersion,
    };
    const grant = await stepUp.createGrant({
      userId: targetId,
      actionScope: STEP_UP_ACTION.AUDIT_EXPORT,
      claims: buildMfaClaims({ securityVersion: live.securityVersion }),
      binding,
    });
    const refreshRow = await prisma.refreshToken.findFirstOrThrow({
      where: { userId: targetId, revokedAt: null },
      select: { id: true, family: true, revokedAt: true },
    });
    expect(refreshRow.revokedAt).toBeNull();

    const origProcess = ctx.p2.sessionPolicy.processIntents.bind(ctx.p2.sessionPolicy);
    let releaseProcess!: () => void;
    const processBlocked = new Promise<void>((resolve) => {
      releaseProcess = resolve;
    });
    jest.spyOn(ctx.p2.sessionPolicy, 'processIntents').mockImplementation(async (ids) => {
      await processBlocked;
      return origProcess(ids);
    });

    const suspendPromise = ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b08c-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      const st = (await prisma.user.findUniqueOrThrow({ where: { id: targetId }, select: { status: true } }))
        .status;
      if (st === UserStatus.SUSPENDED) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: targetId }, select: { status: true } })).status,
    ).toBe(UserStatus.SUSPENDED);

    const midRefresh = await prisma.refreshToken.findUniqueOrThrow({ where: { id: refreshRow.id } });
    expect(midRefresh.revokedAt).not.toBeNull();
    const survivingGrant = await prisma.userMfaStepUpGrant.count({
      where: { userId: targetId, consumedAt: null },
    });
    expect(survivingGrant).toBe(0);
    expect(
      await stepUp.validateGrant(targetId, grant.stepUpToken, STEP_UP_ACTION.AUDIT_EXPORT, binding),
    ).toBe(false);

    releaseProcess();
    await suspendPromise;
    jest.restoreAllMocks();
    await expect(ctx.p2.refresh.rotate(session.refreshToken)).rejects.toThrow();
  });

  it('B08-D — audit persistence rollback leaves no partial global mutation (nonempty row proof)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { email: true, sessionVersion: true, securityVersion: true, status: true },
    });
    await ctx.p2.refresh.issueTokenPair(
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
    const refreshBefore = await prisma.refreshToken.findMany({
      where: { userId: targetId },
      select: { id: true, revokedAt: true, family: true },
    });
    expect(refreshBefore.length).toBeGreaterThan(0);
    const rawGrant = `b08d-grant-${randomUUID()}`;
    await prisma.userMfaStepUpGrant.create({
      data: {
        userId: targetId,
        tokenHash: hashStepUpToken(rawGrant),
        actionScope: STEP_UP_ACTION.AUDIT_EXPORT,
        assuranceLevel: ASSURANCE_LEVEL_MFA,
        authMethods: ['pwd', 'totp'],
        authenticatedAt: new Date(),
        mfaAuthenticatedAt: new Date(),
        tokenFamily: 'b08d-family',
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const grantsBefore = await prisma.userMfaStepUpGrant.findMany({
      where: { userId: targetId },
      select: { id: true, consumedAt: true },
    });
    expect(grantsBefore.length).toBeGreaterThan(0);
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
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
    const refreshAfter = await prisma.refreshToken.findMany({
      where: { userId: targetId },
      select: { id: true, revokedAt: true, family: true },
    });
    expect(refreshAfter).toEqual(refreshBefore);
    const grantsAfter = await prisma.userMfaStepUpGrant.findMany({
      where: { userId: targetId },
      select: { id: true, consumedAt: true },
    });
    expect(grantsAfter).toEqual(grantsBefore);
    expect(await prisma.iamSessionRevocationIntent.count({ where: { userId: targetId } })).toBe(
      intentsBefore,
    );
    expect(await prisma.masterAdminAuditOutbox.count({ where: { subjectUserId: targetId } })).toBe(
      outboxBefore,
    );
  });

  it('B08-E — post-commit acknowledgement failure after durable commit', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `b08e-${randomUUID()}`;
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true },
    });
    jest
      .spyOn(ctx.p2.sessionPolicy, 'processIntents')
      .mockRejectedValueOnce(new Error('B08e_post_commit_ack_loss'));
    await expect(
      ctx.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow('B08e_post_commit_ack_loss');
    jest.restoreAllMocks();
    const afterCommit = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true },
    });
    expect(afterCommit.status).toBe(UserStatus.INACTIVE);
    expect(afterCommit.securityVersion).toBeGreaterThan(before.securityVersion);
    const replay = await ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.previousGlobalStatus).toBe(UserStatus.ACTIVE);
    expect(replay.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: targetId }, select: { securityVersion: true } }))
        .securityVersion,
    ).toBe(afterCommit.securityVersion);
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