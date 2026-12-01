/**
 * USR-P3B.3 SEAL-B — B01 canonical lockset uncovered-organization race.
 */
import { randomUUID } from 'node:crypto';
import {
  BusinessType,
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  PrismaClient,
  UserStatus,
} from '@prisma/client';
import * as concurrency from '@modules/auth/iam-security-mutation-concurrency';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  seedOrgUser,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  ensureRaceBarrierTable,
  resetRaceBarrier,
  setRacePhase,
  waitRacePhaseAtLeast,
} from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B lockset race (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let stack: ReturnType<typeof createUsrP3b3Stack>;
  const req = trustedInternalMaAuditReq;
  let pendingGlobalRaceId: string | null = null;
  let spy: jest.SpyInstance;

  beforeAll(async () => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    stack = createUsrP3b3Stack(prisma);
    await ensureRaceBarrierTable(prisma);
    const original = concurrency.acquireCanonicalSecurityMutationLocks;
    spy = jest
      .spyOn(concurrency, 'acquireCanonicalSecurityMutationLocks')
      .mockImplementation(async (tx, args) => {
        const raceId = pendingGlobalRaceId;
        pendingGlobalRaceId = null;
        if (raceId) {
          await setRacePhase(prisma, raceId, 'a_lock_acquired');
          await waitRacePhaseAtLeast(prismaB, raceId, 'b_started', { timeoutMs: 90_000 });
        }
        return original(tx, args);
      });
  });

  afterAll(async () => {
    spy?.mockRestore();
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  it('B01 — uncovered org during lock admission yields CANONICAL_LOCKSET_RETRY then succeeds on retry', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const beforeTarget = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
    const orgB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgB,
        companyName: 'B01 uncovered org',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    const raceId = `b01-${randomUUID()}`;
    await resetRaceBarrier(prisma, raceId);

    pendingGlobalRaceId = raceId;
    const globalPromise = stack.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `b01-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );

    const competitor = (async () => {
      await waitRacePhaseAtLeast(prismaB, raceId, 'a_lock_acquired', { timeoutMs: 90_000 });
      await stack.membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: `b01-assign-${randomUUID()}`,
          organizationId: orgB,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      );
      await setRacePhase(prismaB, raceId, 'b_started');
    })();

    await competitor;
    await expect(globalPromise).rejects.toMatchObject({ response: { code: 'CANONICAL_LOCKSET_RETRY' } });

    const afterRetryFail = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
    expect(afterRetryFail).toEqual(beforeTarget);
    expect(afterRetryFail.status).toBe(UserStatus.ACTIVE);

    const retry = await stack.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `b01-retry-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(retry.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
    expect(
      await prisma.organizationMembership.count({
        where: { userId: targetId, organizationId: { in: [orgId, orgB] }, status: MembershipStatus.ACTIVE },
      }),
    ).toBe(2);
  });

  it('B01b — global block first denies assign and membership reactivate', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const orgC = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgC,
        companyName: 'B01 post-block',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    await stack.membershipOps.suspendMembership(
      targetId,
      mem.id,
      { idempotencyKey: `b01b-mem-sus-${randomUUID()}` },
      actorId,
      req,
    );

    await stack.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b01b-global-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );

    await expect(
      stack.membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: `b01b-assign-${randomUUID()}`,
          organizationId: orgC,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_NOT_ACTIVE' } });

    await expect(
      stack.membershipOps.reactivateMembership(
        targetId,
        mem.id,
        { idempotencyKey: `b01b-rea-${randomUUID()}` },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_NOT_ACTIVE' } });

    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
      UserStatus.SUSPENDED,
    );
  });
});