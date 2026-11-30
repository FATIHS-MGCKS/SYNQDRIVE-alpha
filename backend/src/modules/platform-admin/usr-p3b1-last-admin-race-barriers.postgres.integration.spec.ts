/**
 * USR-P3B.1 — F01 two effective-admin contention (M22) with org lock ordering.
 */
import { randomUUID } from 'node:crypto';
import {
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { acquireCanonicalSecurityMutationLocks } from '@modules/auth/iam-security-mutation-concurrency';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import { waitUntilOrgAdvisoryLockWaiters } from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
import { LAST_ORG_ADMIN_MESSAGE } from '@shared/auth/permission.constants';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  trustedInternalMaAuditReq,
  seedActiveMembership,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 last-admin race barriers (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let membershipOps: ReturnType<typeof createUsrP3b1MembershipStack>['membershipOps'];
  let roleService: ReturnType<typeof createUsrP3b1MembershipStack>['roleService'];

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    const stack = createUsrP3b1MembershipStack(prisma);
    membershipOps = stack.membershipOps;
    roleService = stack.roleService;
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  const req = trustedInternalMaAuditReq;

  async function seedTwoEffectiveAdmins() {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const adminA = randomUUID();
    const adminB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'Two-admin org',
        businessType: 'RENTAL',
        status: OrganizationStatus.ACTIVE,
      },
    });
    await prisma.user.createMany({
      data: [
        {
          id: actorId,
          email: `ma-${actorId}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        ...[adminA, adminB].map((id) => ({
          id,
          email: `admin-${id.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        })),
      ],
    });
    const memA = await seedActiveMembership(prisma, orgId, adminA, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgId, adminB, MembershipRole.ORG_ADMIN);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(2);
    return { orgId, actorId, adminA, adminB, memA, memB };
  }

  async function runContentionPair(
    first: () => Promise<unknown>,
    second: () => Promise<unknown>,
    memA: { id: string; membershipVersion: number; organizationId: string },
    memB: { id: string; membershipVersion: number; organizationId: string },
  ) {
    const results = await Promise.allSettled([first(), second()]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    expect(results.filter((r) => r.status === 'rejected').length).toBe(1);
    const denied = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(String(denied.reason?.message ?? denied.reason)).toMatch(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
    const afterA = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memA.id } });
    const afterB = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    const changedCount = [
      afterA.membershipVersion > memA.membershipVersion,
      afterB.membershipVersion > memB.membershipVersion,
    ].filter(Boolean).length;
    expect(changedCount).toBe(1);
    const unchanged = afterA.membershipVersion === memA.membershipVersion ? afterA : afterB;
    expect(unchanged.status).toBe(MembershipStatus.ACTIVE);
    expect(await countEffectiveOrgAdmins(prisma, memA.organizationId)).toBe(1);
  }

  it('M22 — two admins: concurrent suspend versus suspend (exactly one winner)', async () => {
    const { actorId, memA, memB } = await seedTwoEffectiveAdmins();
    await runContentionPair(
      () =>
        membershipOps.suspendMembership(
          memA.userId,
          memA.id,
          { idempotencyKey: `m22-sus-a-${randomUUID()}` },
          actorId,
          req,
        ),
      () =>
        membershipOps.suspendMembership(
          memB.userId,
          memB.id,
          { idempotencyKey: `m22-sus-b-${randomUUID()}` },
          actorId,
          req,
        ),
      memA,
      memB,
    );
  });

  it('M22b — two admins: concurrent remove versus remove (exactly one winner)', async () => {
    const { actorId, memA, memB } = await seedTwoEffectiveAdmins();
    await runContentionPair(
      () =>
        membershipOps.removeMembership(
          memA.userId,
          memA.id,
          { idempotencyKey: `m22-rm-a-${randomUUID()}` },
          actorId,
          req,
        ),
      () =>
        membershipOps.removeMembership(
          memB.userId,
          memB.id,
          { idempotencyKey: `m22-rm-b-${randomUUID()}` },
          actorId,
          req,
        ),
      memA,
      memB,
    );
  });

  it('M22c — two admins suspend versus remove on distinct administrators', async () => {
    const { actorId, memA, memB } = await seedTwoEffectiveAdmins();
    await runContentionPair(
      () =>
        membershipOps.suspendMembership(
          memA.userId,
          memA.id,
          { idempotencyKey: `m22-mix-sus-${randomUUID()}` },
          actorId,
          req,
        ),
      () =>
        membershipOps.removeMembership(
          memB.userId,
          memB.id,
          { idempotencyKey: `m22-mix-rm-${randomUUID()}` },
          actorId,
          req,
        ),
      memA,
      memB,
    );
  });

  it('S02 — cross-target demote A versus remove B (concurrent)', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    await roleService.ensureDefaultRoles(orgId, actorId);
    const workerRole = await prisma.organizationRole.findFirstOrThrow({
      where: { organizationId: orgId, membershipRole: MembershipRole.WORKER },
    });
    await runContentionPair(
      () => roleService.assignRoleToUser(orgId, memA.userId, workerRole.id, actorId),
      () =>
        membershipOps.removeMembership(
          memB.userId,
          memB.id,
          { idempotencyKey: `s02-rm-b-${randomUUID()}` },
          actorId,
          req,
        ),
      memA,
      memB,
    );
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  });

  it('S02 — cross-target remove B versus demote A (concurrent, reversed arms)', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    await roleService.ensureDefaultRoles(orgId, actorId);
    const workerRole = await prisma.organizationRole.findFirstOrThrow({
      where: { organizationId: orgId, membershipRole: MembershipRole.WORKER },
    });
    await runContentionPair(
      () =>
        membershipOps.removeMembership(
          memB.userId,
          memB.id,
          { idempotencyKey: `s02-rm-b2-${randomUUID()}` },
          actorId,
          req,
        ),
      () => roleService.assignRoleToUser(orgId, memA.userId, workerRole.id, actorId),
      memB,
      memA,
    );
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  });

  it('F01 — barrier ordering: first suspend commits before second suspend admitted', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const versionB = memB.membershipVersion;
    const second = membershipOps.suspendMembership(
      memB.userId,
      memB.id,
      { idempotencyKey: `m22-bar-b-${randomUUID()}` },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [memA.userId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 45_000 });
        await tx.organizationMembership.update({
          where: { id: memA.id },
          data: { status: MembershipStatus.SUSPENDED, membershipVersion: { increment: 1 } },
        });
      },
      { timeout: 60_000, maxWait: 60_000 },
    );
    await expect(second).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
    const loser = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    expect(loser.status).toBe(MembershipStatus.ACTIVE);
    expect(loser.membershipVersion).toBe(versionB);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  });
});