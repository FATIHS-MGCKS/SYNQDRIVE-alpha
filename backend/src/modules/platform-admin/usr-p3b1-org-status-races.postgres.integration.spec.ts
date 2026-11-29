/**
 * USR-P3B.1 — F02 organization / target status admission races.
 */
import { randomUUID } from 'node:crypto';
import {
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  PrismaClient,
  UserStatus,
} from '@prisma/client';
import { acquireCanonicalSecurityMutationLocks } from '@modules/auth/iam-security-mutation-concurrency';
import { waitUntilOrgAdvisoryLockWaiters } from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  defaultMaAuditReq,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 org status races (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let membershipOps: ReturnType<typeof createUsrP3b1MembershipStack>['membershipOps'];

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    ({ membershipOps } = createUsrP3b1MembershipStack(prisma));
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  const req = defaultMaAuditReq;

  it('M20a — org suspension commits before assign admission', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const assignPromise = membershipOps.assignMembership(
      targetId,
      {
        idempotencyKey: `m20a-${randomUUID()}`,
        organizationId: orgId,
        membershipRole: MembershipRole.WORKER,
      },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 45_000 });
        await tx.organization.update({
          where: { id: orgId },
          data: { status: OrganizationStatus.SUSPENDED },
        });
      },
      { timeout: 60_000, maxWait: 60_000 },
    );
  await expect(assignPromise).rejects.toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
    expect(
      (await prisma.organization.findUnique({ where: { id: orgId } }))?.status,
    ).toBe(OrganizationStatus.SUSPENDED);
  });

  it('M20b — assign commits before org suspension (membership may persist)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `m20b-${randomUUID()}`;
    await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    await prisma.organization.update({
      where: { id: orgId },
      data: { status: OrganizationStatus.SUSPENDED },
    });
    const mem = await prisma.organizationMembership.findFirst({ where: { userId: targetId, organizationId: orgId } });
    expect(mem?.status).toBe(MembershipStatus.ACTIVE);
    await expect(
      membershipOps.inviteMembership(
        targetId,
        { idempotencyKey: `m20b-inv-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
  });

  it('F02 — target global SUSPENDED blocks assign grant', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma, { userStatus: UserStatus.SUSPENDED });
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: `tgt-st-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_NOT_ACTIVE' } });
  });

  it('F02 — stale actor authority after concurrent suspension', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const assignPromise = membershipOps.assignMembership(
      targetId,
      {
        idempotencyKey: `stale-${randomUUID()}`,
        organizationId: orgId,
        membershipRole: MembershipRole.WORKER,
      },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 45_000 });
        await tx.user.update({ where: { id: actorId }, data: { status: UserStatus.SUSPENDED } });
      },
      { timeout: 60_000, maxWait: 60_000 },
    );
    await expect(assignPromise).rejects.toMatchObject({ response: { code: 'PRIVILEGED_ACTOR_NOT_ACTIVE' } });
    expect(await prisma.organizationMembership.count({ where: { userId: targetId, organizationId: orgId } })).toBe(0);
  });

  it('M20c — org suspension before invite grant', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const invitePromise = membershipOps.inviteMembership(
      targetId,
      { idempotencyKey: `m20c-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 45_000 });
        await tx.organization.update({
          where: { id: orgId },
          data: { status: OrganizationStatus.SUSPENDED },
        });
      },
      { timeout: 60_000, maxWait: 60_000 },
    );
    await expect(invitePromise).rejects.toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
  });
});