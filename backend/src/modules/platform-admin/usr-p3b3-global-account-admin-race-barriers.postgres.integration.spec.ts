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
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 global account admin race barriers (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let lifecycle: ReturnType<typeof createUsrP3b3Stack>['globalAccountLifecycle'];
  const req = { method: 'POST' as const, ip: '127.0.0.1', headers: { 'user-agent': 'jest' }, trustedInternalExecution: true as const };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    ({ globalAccountLifecycle: lifecycle } = createUsrP3b3Stack(prisma));
  });

  afterAll(async () => {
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
});