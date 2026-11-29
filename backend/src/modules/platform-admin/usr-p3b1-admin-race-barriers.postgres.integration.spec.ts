/**
 * USR-P3B.1 — E03 admin/org races (PostgreSQL lock ordering).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, MembershipStatus, OrganizationStatus, PrismaClient, UserPlatformRole, UserStatus } from '@prisma/client';
import { acquireCanonicalSecurityMutationLocks } from '@modules/auth/iam-security-mutation-concurrency';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  defaultMaAuditReq,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 admin race barriers (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let membershipOps: ReturnType<typeof createUsrP3b1MembershipStack>['membershipOps'];

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    ({ membershipOps } = createUsrP3b1MembershipStack(prisma));
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const req = defaultMaAuditReq;

  async function seedOrgWithThreeAdmins() {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const adminA = randomUUID();
    const adminB = randomUUID();
    const adminC = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'Three admin org',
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
        ...[adminA, adminB, adminC].map((id) => ({
          id,
          email: `admin-${id.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        })),
      ],
    });
    const memA = await seedActiveMembership(prisma, orgId, adminA, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgId, adminB, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgId, adminC, MembershipRole.ORG_ADMIN);
    return { orgId, actorId, memA, memB };
  }

  it('E03 — two distinct effective administrators concurrently suspended', async () => {
    const { actorId, memA, memB } = await seedOrgWithThreeAdmins();
    await Promise.all([
      membershipOps.suspendMembership(
        memA.userId,
        memA.id,
        { idempotencyKey: `race-sus-a-${randomUUID()}` },
        actorId,
        req,
      ),
      membershipOps.suspendMembership(
        memB.userId,
        memB.id,
        { idempotencyKey: `race-sus-b-${randomUUID()}` },
        actorId,
        req,
      ),
    ]);
    expect(
      (await prisma.organizationMembership.findUnique({ where: { id: memA.id } }))?.status,
    ).toBe(MembershipStatus.SUSPENDED);
    expect(
      (await prisma.organizationMembership.findUnique({ where: { id: memB.id } }))?.status,
    ).toBe(MembershipStatus.SUSPENDED);
  });

  it('M20 — organization status transaction race denies assign grant', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const assignPromise = membershipOps.assignMembership(
      targetId,
      {
        idempotencyKey: `race-assign-${randomUUID()}`,
        organizationId: orgId,
        membershipRole: MembershipRole.WORKER,
      },
      actorId,
      req,
    );
    const orgSuspendPromise = prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await tx.organization.update({
          where: { id: orgId },
          data: { status: OrganizationStatus.SUSPENDED },
        });
      },
      { timeout: 60_000, maxWait: 60_000 },
    );
    const [assignResult] = await Promise.allSettled([assignPromise, orgSuspendPromise]);
    expect(orgSuspendPromise).toBeDefined();
    const org = await prisma.organization.findUnique({ where: { id: orgId } });
    if (assignResult.status === 'rejected') {
      expect(assignResult.reason).toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
      expect(org?.status).toBe(OrganizationStatus.SUSPENDED);
      return;
    }
    expect(org?.status).toBe(OrganizationStatus.ACTIVE);
    const membership = await prisma.organizationMembership.findFirst({
      where: { userId: targetId, organizationId: orgId },
    });
    expect(membership?.status).toBe(MembershipStatus.ACTIVE);
  });

  it('E03 — suspend versus remove on distinct administrators concurrently', async () => {
    const { orgId, actorId, memA, memB } = await seedOrgWithThreeAdmins();
    const [suspendResult, removeResult] = await Promise.allSettled([
      membershipOps.suspendMembership(
        memA.userId,
        memA.id,
        { idempotencyKey: `race-mix-sus-${randomUUID()}` },
        actorId,
        req,
      ),
      membershipOps.removeMembership(
        memB.userId,
        memB.id,
        { idempotencyKey: `race-mix-rm-${randomUUID()}` },
        actorId,
        req,
      ),
    ]);
    expect(suspendResult.status).toBe('fulfilled');
    expect(removeResult.status).toBe('fulfilled');
    expect(
      (await prisma.organizationMembership.findUnique({ where: { id: memA.id } }))?.status,
    ).toBe(MembershipStatus.SUSPENDED);
    expect(
      (await prisma.organizationMembership.findUnique({ where: { id: memB.id } }))?.status,
    ).toBe(MembershipStatus.REMOVED);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  });

  it('E03 — two distinct effective administrators concurrently removed', async () => {
    const { orgId, actorId, memA, memB } = await seedOrgWithThreeAdmins();
    await Promise.all([
      membershipOps.removeMembership(
        memA.userId,
        memA.id,
        { idempotencyKey: `race-rm-a-${randomUUID()}` },
        actorId,
        req,
      ),
      membershipOps.removeMembership(
        memB.userId,
        memB.id,
        { idempotencyKey: `race-rm-b-${randomUUID()}` },
        actorId,
        req,
      ),
    ]);
    expect(
      (await prisma.organizationMembership.findUnique({ where: { id: memA.id } }))?.status,
    ).toBe(MembershipStatus.REMOVED);
    expect(
      (await prisma.organizationMembership.findUnique({ where: { id: memB.id } }))?.status,
    ).toBe(MembershipStatus.REMOVED);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  });
});