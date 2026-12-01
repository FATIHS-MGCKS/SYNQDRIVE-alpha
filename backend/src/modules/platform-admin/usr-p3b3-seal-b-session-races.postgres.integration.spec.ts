/**
 * USR-P3B.3 SEAL-B — B04 GL17 session issuance / refresh / MFA races.
 */
import { randomUUID } from 'node:crypto';
import { PrismaClient, UserPlatformRole, UserStatus } from '@prisma/client';
import { acquireOrgSessionWriteLock } from '@modules/auth/refresh-token-session-concurrency';
import {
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

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B session races (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let ctx: ReturnType<typeof createUsrP3b3SessionEvidenceStack>;
  const req = trustedInternalMaAuditReq;

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    ctx = createUsrP3b3SessionEvidenceStack(prisma);
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  it('B04 — concurrent session issuance vs global suspend fail-closed (GL17 barrier)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { sessionVersion: true, securityVersion: true },
    });

    const suspendPromise = ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b04-issue-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );

    const holder = prisma.$transaction(
      async (tx) => {
        await acquireOrgSessionWriteLock(tx, orgId);
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await new Promise((r) => setTimeout(r, 75));
      },
      { timeout: 120_000, maxWait: 120_000 },
    );

    const issuePromise = ctx.p2.refresh.issueTokenPair(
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

    const results = await Promise.allSettled([suspendPromise, holder, issuePromise]);
    expect(results[0]?.status).toBe('fulfilled');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
      UserStatus.SUSPENDED,
    );
    if (results[2]?.status === 'fulfilled') {
      await expect(
        ctx.p2.authority.validateAccessJwt(
          decodeAccessToken((results[2] as PromiseFulfilledResult<Awaited<ReturnType<typeof ctx.p2.refresh.issueTokenPair>>>).value.accessToken) as never,
        ),
      ).rejects.toThrow();
    }
  });

  it('B04b — refresh rotate contends with global deactivate under user advisory lock', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { sessionVersion: true, securityVersion: true },
    });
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

    const { completion, release } = holdUserSessionWriteLockTransaction(prisma, targetId);
    await waitUntilUserAdvisoryLockHeld(prismaB, targetId);

    const deactivatePromise = ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `b04b-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );

    release();
    await completion;
    const deactResult = await deactivatePromise;
    expect(deactResult.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
    await expect(ctx.p2.refresh.rotate(session.refreshToken)).rejects.toThrow();
  });

  it('B04c — refresh rotate loses race when global suspend holds org advisory lock', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { sessionVersion: true, securityVersion: true },
    });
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
    const suspendPromise = ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b04c-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const holder = prisma.$transaction(
      async (tx) => {
        await acquireOrgSessionWriteLock(tx, orgId);
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await new Promise((r) => setTimeout(r, 75));
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    const rotatePromise = ctx.p2.refresh.rotate(session.refreshToken);
    await Promise.allSettled([suspendPromise, holder, rotatePromise]);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
      UserStatus.SUSPENDED,
    );
    await expect(ctx.p2.refresh.rotate(session.refreshToken)).rejects.toThrow();
  });
});