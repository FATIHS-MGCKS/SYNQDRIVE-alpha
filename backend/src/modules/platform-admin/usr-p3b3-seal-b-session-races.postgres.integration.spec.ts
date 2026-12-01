/**
 * USR-P3B.3 SEAL-B — B04 GL17 session issuance / refresh / MFA races.
 */
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { PrismaClient, UserPlatformRole, UserStatus } from '@prisma/client';
import { acquireOrgSessionWriteLock } from '@modules/auth/refresh-token-session-concurrency';
import { AuthMfaLoginService } from '@modules/auth/auth-mfa-login.service';
import { encryptMfaSecret } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { authenticator } from 'otplib';
import {
  holdOrgSessionWriteLockTransaction,
  holdUserSessionWriteLockTransaction,
  waitUntilOrgAdvisoryLockWaiters,
  waitUntilUserAdvisoryLockHeld,
} from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3SessionEvidenceStack,
  decodeAccessToken,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  seedOrgUser,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3a3FirstLoginHttpDb,
  createUsrP3a3FirstLoginHttpApp,
  USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET,
} from '@modules/users/testing/usr-p3a3-first-login-http-pg.harness';
import { MfaFactorType } from '@prisma/client';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B session races (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let ctx: ReturnType<typeof createUsrP3b3SessionEvidenceStack>;
  const req = trustedInternalMaAuditReq;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    ctx = createUsrP3b3SessionEvidenceStack(prisma);
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  async function seedTargetSessionBundle() {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { sessionVersion: true, securityVersion: true },
    });
    return { orgId, actorId, targetId, mem, email, live };
  }

  it.each([
    ['suspend-first', 'suspend'] as const,
    ['issue-first', 'issue'] as const,
  ])('B04 — deterministic issuance vs global block (%s)', async (_label, first) => {
    const { orgId, actorId, targetId, mem, email, live } = await seedTargetSessionBundle();
    const suspendDto = {
      idempotencyKey: `b04-${first}-${randomUUID()}`,
      reason: GOVERNED_SUSPEND_REASON,
    };
    const issueInput = {
      id: targetId,
      email,
      platformRole: UserPlatformRole.USER,
      sessionVersion: live.sessionVersion,
      securityVersion: live.securityVersion,
    };
    const issueScope = {
      organizationId: orgId,
      membershipId: mem.id,
      role: 'WORKER' as const,
      membershipVersion: mem.membershipVersion,
    };

    let issueResult: Awaited<ReturnType<typeof ctx.p2.refresh.issueTokenPair>> | undefined;

    if (first === 'suspend') {
      const { release, completion } = holdOrgSessionWriteLockTransaction(prisma, orgId);
      const suspendPromise = ctx.globalAccountLifecycle.suspendGlobalAccount(
        targetId,
        suspendDto,
        actorId,
        req,
      );
      await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
      const issuePromise = ctx.p2.refresh.issueTokenPair(issueInput, issueScope);
      release();
      await completion;
      const settled = await Promise.allSettled([suspendPromise, issuePromise]);
      if (settled[1]?.status === 'fulfilled') {
        issueResult = settled[1].value;
      }
    } else {
      const issuePromise = ctx.p2.refresh.issueTokenPair(issueInput, issueScope);
      const suspendPromise = ctx.globalAccountLifecycle.suspendGlobalAccount(
        targetId,
        suspendDto,
        actorId,
        req,
      );
      const settled = await Promise.allSettled([issuePromise, suspendPromise]);
      if (settled[0]?.status === 'fulfilled') {
        issueResult = settled[0].value;
      }
    }

    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
      UserStatus.SUSPENDED,
    );
    if (issueResult?.accessToken) {
      await expect(
        ctx.p2.authority.validateAccessJwt(decodeAccessToken(issueResult.accessToken) as never),
      ).rejects.toThrow();
    }
  });

  it.each([
    ['deactivate-first', 'deactivate'] as const,
    ['rotate-first', 'rotate'] as const,
  ])('B04b — refresh rotation vs global deactivate (%s)', async (_label, first) => {
    const { orgId, actorId, targetId, mem, email, live } = await seedTargetSessionBundle();
    const session = await ctx.p2.refresh.issueTokenPair(
      {
        id: targetId,
        email,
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

    const deactivateDto = {
      idempotencyKey: `b04b-${first}-${randomUUID()}`,
      reason: GOVERNED_DEACTIVATE_REASON,
    };

    if (first === 'deactivate') {
      const { release, completion } = holdUserSessionWriteLockTransaction(prisma, targetId);
      const deactivatePromise = ctx.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        deactivateDto,
        actorId,
        req,
      );
      await waitUntilUserAdvisoryLockHeld(prismaB, targetId);
      const rotatePromise = ctx.p2.refresh.rotate(session.refreshToken);
      release();
      await completion;
      await Promise.allSettled([deactivatePromise, rotatePromise]);
      await expect(ctx.p2.refresh.rotate(session.refreshToken)).rejects.toThrow();
    } else {
      const rotateResult = await ctx.p2.refresh.rotate(session.refreshToken);
      await ctx.p2.authority.validateAccessJwt(decodeAccessToken(rotateResult.accessToken) as never);
      const deactivateResult = await ctx.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        deactivateDto,
        actorId,
        req,
      );
      expect(deactivateResult.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
      await expect(ctx.p2.refresh.rotate(rotateResult.refreshToken)).rejects.toThrow();
    }
  });

  it.each([
    ['suspend-first', 'suspend'] as const,
    ['rotate-first', 'rotate'] as const,
  ])('B04c — refresh rotation vs global suspend (%s)', async (_label, first) => {
    const { orgId, actorId, targetId, mem, email, live } = await seedTargetSessionBundle();
    const session = await ctx.p2.refresh.issueTokenPair(
      {
        id: targetId,
        email,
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
    const suspendDto = {
      idempotencyKey: `b04c-${first}-${randomUUID()}`,
      reason: GOVERNED_SUSPEND_REASON,
    };

    if (first === 'suspend') {
      const suspendPromise = ctx.globalAccountLifecycle.suspendGlobalAccount(
        targetId,
        suspendDto,
        actorId,
        req,
      );
      const holder = prisma.$transaction(
        async (tx) => {
          await acquireOrgSessionWriteLock(tx, orgId);
          await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
          await new Promise((r) => setTimeout(r, 50));
        },
        { timeout: 120_000, maxWait: 120_000 },
      );
      const rotatePromise = ctx.p2.refresh.rotate(session.refreshToken);
      await Promise.allSettled([suspendPromise, holder, rotatePromise]);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
        UserStatus.SUSPENDED,
      );
      await expect(ctx.p2.refresh.rotate(session.refreshToken)).rejects.toThrow();
    } else {
      const rotated = await ctx.p2.refresh.rotate(session.refreshToken);
      await ctx.p2.authority.validateAccessJwt(decodeAccessToken(rotated.accessToken) as never);
      await ctx.globalAccountLifecycle.suspendGlobalAccount(targetId, suspendDto, actorId, req);
      await expect(ctx.p2.refresh.rotate(rotated.refreshToken)).rejects.toThrow();
    }
  });

  it('B04d — valid MFA completion race fails closed under in-flight global suspend', async () => {
    assertUsrP3a3FirstLoginHttpDb(USR_P3B3_PG_OPT_IN);
    process.env.JWT_SECRET = USR_P3A3_FIRST_LOGIN_HTTP_JWT_SECRET;
    const loginCtx = await createUsrP3a3FirstLoginHttpApp(prisma);
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    const password = 'B04d-Strong-MFA-Passw0rd!';
    const totpSecret = authenticator.generateSecret();
    await prisma.user.update({
      where: { id: targetId },
      data: { passwordHash: await bcrypt.hash(password, 10) },
    });
    await prisma.userMfaFactor.create({
      data: {
        userId: targetId,
        factorType: MfaFactorType.TOTP,
        encryptedSecret: encryptMfaSecret(totpSecret),
        label: 'b04d',
        verifiedAt: new Date(),
        enabledAt: new Date(),
      },
    });
    try {
      const authMfa: AuthMfaLoginService = loginCtx.app.get(AuthMfaLoginService);
      const targetLive = await prisma.user.findUniqueOrThrow({
        where: { id: targetId },
        select: { sessionVersion: true, securityVersion: true },
      });
      const pending = authMfa.signMfaPendingToken({
        userId: targetId,
        sessionVersion: targetLive.sessionVersion,
        securityVersion: targetLive.securityVersion,
        platformRole: UserPlatformRole.USER,
      });

      const { release, completion } = holdOrgSessionWriteLockTransaction(prisma, orgId);
      const suspendPromise = ctx.globalAccountLifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: `b04d-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      );
      await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
      const mfaPromise = authMfa.completeLoginMfa({
        mfaPendingToken: pending,
        code: authenticator.generate(totpSecret),
      });
      release();
      await completion;
      const mfaResult = await mfaPromise.catch((err) => err);
      await suspendPromise;
      expect(mfaResult).toBeInstanceOf(Error);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
        UserStatus.SUSPENDED,
      );
      await expect(
        authMfa.completeLoginMfa({
          mfaPendingToken: pending,
          code: authenticator.generate(totpSecret),
        }),
      ).rejects.toThrow();
    } finally {
      await loginCtx.app.close();
    }
  });
});