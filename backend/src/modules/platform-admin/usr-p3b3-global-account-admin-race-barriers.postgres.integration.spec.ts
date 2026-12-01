/**
 * USR-P3B.3 — concurrent global account mutations (PostgreSQL lock ordering).
 */
import { randomUUID } from 'node:crypto';
import {
  MembershipRole,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import { acquireOrgSessionWriteLock } from '@modules/auth/refresh-token-session-concurrency';
import { waitUntilOrgAdvisoryLockWaiters } from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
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

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 global account admin race barriers (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let lifecycle: ReturnType<typeof createUsrP3b3Stack>['globalAccountLifecycle'];
  const req = trustedInternalMaAuditReq;

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    ({ globalAccountLifecycle: lifecycle } = createUsrP3b3Stack(prisma));
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  async function seedThreeAdminOrg() {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const adminA = randomUUID();
    const adminB = randomUUID();
    const adminC = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'GA three-admin org',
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
          email: `ga-admin-${id.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        })),
      ],
    });
    await seedActiveMembership(prisma, orgId, adminA, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgId, adminB, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgId, adminC, MembershipRole.ORG_ADMIN);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(3);
    return { orgId, actorId, adminA, adminB };
  }

  it('R02 — lockset acquires every active membership organization', async () => {
    const orgA = randomUUID();
    const orgB = randomUUID();
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.organization.createMany({
      data: [
        { id: orgA, companyName: 'Lockset A', businessType: 'RENTAL', status: OrganizationStatus.ACTIVE },
        { id: orgB, companyName: 'Lockset B', businessType: 'RENTAL', status: OrganizationStatus.ACTIVE },
      ],
    });
    await prisma.user.createMany({
      data: [
        {
          id: actorId,
          email: `r02-a-${actorId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        {
          id: targetId,
          email: `r02-t-${targetId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await seedActiveMembership(prisma, orgA, targetId, MembershipRole.WORKER);
    await seedActiveMembership(prisma, orgB, targetId, MembershipRole.WORKER);
    const spy = jest.spyOn(
      await import('@modules/auth/iam-security-mutation-concurrency'),
      'acquireCanonicalSecurityMutationLocks',
    );
    await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `r02-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(spy).toHaveBeenCalled();
    const call = spy.mock.calls.find((c) => {
      const arg = c[1] as { organizationIds?: string[] };
      return Array.isArray(arg?.organizationIds) && arg.organizationIds.length >= 2;
    });
    expect(call).toBeDefined();
    const lockArg = call![1] as { organizationIds?: Iterable<string> };
    const orgIds = Array.from(lockArg.organizationIds ?? []);
    const expectedOrgs = [orgA, orgB].sort();
    expect([...orgIds].sort()).toEqual(expectedOrgs);
    spy.mockRestore();
  });

  it('E03 — concurrent suspend vs deactivate on distinct users succeeds', async () => {
    const { actorId, adminA, adminB } = await seedThreeAdminOrg();
    const results = await Promise.allSettled([
      lifecycle.suspendGlobalAccount(
        adminA,
        { idempotencyKey: `race-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
      lifecycle.deactivateGlobalAccount(
        adminB,
        { idempotencyKey: `race-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ]);
    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    const statuses = await prisma.user.findMany({
      where: { id: { in: [adminA, adminB] } },
      select: { status: true },
    });
    expect(statuses.map((s) => s.status).sort()).toEqual([UserStatus.INACTIVE, UserStatus.SUSPENDED].sort());
  });

  it('GL26 — global suspend waits on org advisory lock waiters', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const suspendPromise = lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `gl26-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const holder = prisma.$transaction(
      async (tx) => {
        await acquireOrgSessionWriteLock(tx, orgId);
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await new Promise((r) => setTimeout(r, 100));
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await Promise.all([suspendPromise, holder]);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    expect(row.status).toBe(UserStatus.SUSPENDED);
  });
});