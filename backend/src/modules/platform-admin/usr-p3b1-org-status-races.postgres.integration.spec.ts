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
  admittedMaAuditReq,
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
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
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

  it('R01 — target global SUSPENDED commits during assign admission race', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const admitted = admittedMaAuditReq(actorId, { securityVersion: 0, sessionVersion: 0 });
    const assignPromise = membershipOps.assignMembership(
      targetId,
      {
        idempotencyKey: `r01-tgt-${randomUUID()}`,
        organizationId: orgId,
        membershipRole: MembershipRole.WORKER,
      },
      actorId,
      admitted,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await tx.user.update({
          where: { id: targetId },
          data: { status: UserStatus.SUSPENDED },
        });
      },
      { timeout: 90_000, maxWait: 90_000 },
    );
    await expect(assignPromise).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_NOT_ACTIVE' } });
    const target = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    expect(target.status).toBe(UserStatus.SUSPENDED);
    expect(await prisma.organizationMembership.count({ where: { userId: targetId, organizationId: orgId } })).toBe(0);
  });

  it('R02 — stale actor securityVersion after concurrent revocation', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const admitted = admittedMaAuditReq(actorId, { securityVersion: 0, sessionVersion: 0 });
    const assignPromise = membershipOps.assignMembership(
      targetId,
      {
        idempotencyKey: `r02-sec-${randomUUID()}`,
        organizationId: orgId,
        membershipRole: MembershipRole.WORKER,
      },
      actorId,
      admitted,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await tx.user.update({
          where: { id: actorId },
          data: { securityVersion: { increment: 1 } },
        });
      },
      { timeout: 90_000, maxWait: 90_000 },
    );
    await expect(assignPromise).rejects.toMatchObject({ response: { code: 'PRIVILEGED_ACTOR_SECURITY_STALE' } });
    expect(await prisma.organizationMembership.count({ where: { userId: targetId, organizationId: orgId } })).toBe(0);
  });

  it('R02 — stale actor authority after concurrent suspension', async () => {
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
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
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
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await tx.organization.update({
          where: { id: orgId },
          data: { status: OrganizationStatus.SUSPENDED },
        });
      },
      { timeout: 60_000, maxWait: 60_000 },
    );
    await expect(invitePromise).rejects.toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
  });

  it('R01 — org suspension before reactivate grant (barrier)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    await membershipOps.suspendMembership(
      targetId,
      mem.id,
      { idempotencyKey: `r01-pre-${randomUUID()}` },
      actorId,
      req,
    );
    const reactivatePromise = membershipOps.reactivateMembership(
      targetId,
      mem.id,
      { idempotencyKey: `r01-rea-${randomUUID()}` },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await tx.organization.update({
          where: { id: orgId },
          data: { status: OrganizationStatus.SUSPENDED },
        });
      },
      { timeout: 90_000, maxWait: 90_000 },
    );
    await expect(reactivatePromise).rejects.toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
    const row = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(row.status).toBe(MembershipStatus.SUSPENDED);
  });
});