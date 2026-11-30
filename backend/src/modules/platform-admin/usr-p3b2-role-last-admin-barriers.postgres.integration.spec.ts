/**
 * USR-P3B.2 — deterministic last-effective-admin barriers (S03, RP21–RP23).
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
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  seedActiveMembership,
  trustedInternalMaAuditReq,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 last-admin barriers (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleService: ReturnType<typeof createUsrP3b2Stack>['roleService'];
  let roleVersion: ReturnType<typeof createUsrP3b2Stack>['roleVersion'];
  let membershipOps: ReturnType<typeof createUsrP3b1MembershipStack>['membershipOps'];

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    const stack = createUsrP3b2Stack(prisma);
    roleOps = stack.roleOps;
    roleService = stack.roleService;
    roleVersion = stack.roleVersion;
    membershipOps = createUsrP3b1MembershipStack(prisma).membershipOps;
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
    await roleService.ensureDefaultRoles(orgId, actorId);
    const memA = await seedActiveMembership(prisma, orgId, adminA, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgId, adminB, MembershipRole.ORG_ADMIN);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(2);
    return { orgId, actorId, adminA, adminB, memA, memB };
  }

  async function demoteWinnerUnderLock(
    orgId: string,
    actorId: string,
    winnerMemId: string,
    winnerUserId: string,
    loserUserId: string,
    loserMemId: string,
    workerRoleId: string,
    loserPromise: Promise<unknown>,
  ) {
    const versionB = (
      await prisma.organizationMembership.findUniqueOrThrow({ where: { id: loserMemId } })
    ).membershipVersion;
    const roleB = (
      await prisma.organizationMembership.findUniqueOrThrow({ where: { id: loserMemId } })
    ).organizationRoleId;
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [winnerUserId, loserUserId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await roleVersion.assignRoleToMembershipInTransaction(tx, {
          orgId,
          membershipId: winnerMemId,
          roleId: workerRoleId,
          actorUserId: actorId,
          input: {},
        });
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await expect(loserPromise).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
    const loser = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: loserMemId } });
    expect(loser.status).toBe(MembershipStatus.ACTIVE);
    expect(loser.membershipVersion).toBe(versionB);
    expect(loser.organizationRoleId).toBe(roleB);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  }

  it('S03 A1 — downgrade A wins under lock before downgrade B', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const loserPromise = roleOps.changeMembershipRole(
      memB.userId,
      memB.id,
      { idempotencyKey: `s03-a1b-${randomUUID()}`, organizationRoleId: workerRole!.id },
      actorId,
      req,
    );
    await demoteWinnerUnderLock(
      orgId,
      actorId,
      memA.id,
      memA.userId,
      memB.userId,
      memB.id,
      workerRole!.id,
      loserPromise,
    );
  });

  it('S03 A2 — downgrade B wins under lock before downgrade A', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const loserPromise = roleOps.changeMembershipRole(
      memA.userId,
      memA.id,
      { idempotencyKey: `s03-a2a-${randomUUID()}`, organizationRoleId: workerRole!.id },
      actorId,
      req,
    );
    await demoteWinnerUnderLock(
      orgId,
      actorId,
      memB.id,
      memB.userId,
      memA.userId,
      memA.id,
      workerRole!.id,
      loserPromise,
    );
  });

  it('S03 B1 — downgrade A wins before suspend B', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const loserPromise = membershipOps.suspendMembership(
      memB.userId,
      memB.id,
      { idempotencyKey: `s03-b1sus-${randomUUID()}` },
      actorId,
      req,
    );
    await demoteWinnerUnderLock(
      orgId,
      actorId,
      memA.id,
      memA.userId,
      memB.userId,
      memB.id,
      workerRole!.id,
      loserPromise,
    );
  });

  it('S03 B2 — suspend B wins before downgrade A', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const versionA = memA.membershipVersion;
    const suspendPromise = membershipOps.suspendMembership(
      memB.userId,
      memB.id,
      { idempotencyKey: `s03-b2sus-${randomUUID()}` },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [memA.userId, memB.userId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await suspendPromise;
    await expect(
      roleOps.changeMembershipRole(
        memA.userId,
        memA.id,
        { idempotencyKey: `s03-b2a-${randomUUID()}`, organizationRoleId: workerRole!.id },
        actorId,
        req,
      ),
    ).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
    const loserA = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memA.id } });
    expect(loserA.membershipVersion).toBe(versionA);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  });

  it('S03 C1 — downgrade A wins before remove B', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const loserPromise = membershipOps.removeMembership(
      memB.userId,
      memB.id,
      { idempotencyKey: `s03-c1rm-${randomUUID()}` },
      actorId,
      req,
    );
    await demoteWinnerUnderLock(
      orgId,
      actorId,
      memA.id,
      memA.userId,
      memB.userId,
      memB.id,
      workerRole!.id,
      loserPromise,
    );
  });

  it('S03 C2 — remove B wins before downgrade A', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const versionA = memA.membershipVersion;
    const removePromise = membershipOps.removeMembership(
      memB.userId,
      memB.id,
      { idempotencyKey: `s03-c2rm-${randomUUID()}` },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [memA.userId, memB.userId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await removePromise;
    await expect(
      roleOps.changeMembershipRole(
        memA.userId,
        memA.id,
        { idempotencyKey: `s03-c2a-${randomUUID()}`, organizationRoleId: workerRole!.id },
        actorId,
        req,
      ),
    ).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
    const loserA = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memA.id } });
    expect(loserA.membershipVersion).toBe(versionA);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  });
});