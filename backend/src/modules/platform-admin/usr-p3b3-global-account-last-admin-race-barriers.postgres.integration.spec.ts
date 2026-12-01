/**
 * USR-P3B.3 — last-effective-admin contention under global account block (G22 / F01).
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
import { LAST_ORG_ADMIN_MESSAGE } from '@shared/auth/permission.constants';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_DEACTIVATE_REASON,
  seedActiveMembership,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 global account last-admin race barriers (PostgreSQL)', () => {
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

  async function seedTwoEffectiveAdmins() {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const adminA = randomUUID();
    const adminB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'GA two-admin org',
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
          email: `ga-adm-${id.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        })),
      ],
    });
    await seedActiveMembership(prisma, orgId, adminA, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgId, adminB, MembershipRole.ORG_ADMIN);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(2);
    return { orgId, actorId, adminA, adminB };
  }

  it('GL25 — concurrent global deactivate on two-org-admins allows exactly one', async () => {
    const { actorId, adminA, adminB } = await seedTwoEffectiveAdmins();
    const results = await Promise.allSettled([
      lifecycle.deactivateGlobalAccount(
        adminA,
        { idempotencyKey: `g22a-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
      lifecycle.deactivateGlobalAccount(
        adminB,
        { idempotencyKey: `g22b-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    expect(results.filter((r) => r.status === 'rejected').length).toBe(1);
    const denied = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(String(denied.reason?.message ?? denied.reason)).toMatch(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
    expect(await countEffectiveOrgAdmins(prisma, (await prisma.organizationMembership.findFirst({ where: { userId: adminA } }))!.organizationId)).toBe(1);
  });
});