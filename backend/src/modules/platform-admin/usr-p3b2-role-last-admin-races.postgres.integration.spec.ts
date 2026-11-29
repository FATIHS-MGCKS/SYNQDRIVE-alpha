/**
 * USR-P3B.2 — last effective admin protection and concurrent role/lifecycle races (RP19–RP23).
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
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import { LAST_ORG_ADMIN_MESSAGE } from '@shared/auth/permission.constants';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  seedP3b2WorkerContext,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  defaultMaAuditReq,
  seedActiveMembership,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 role last-admin races (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleService: ReturnType<typeof createUsrP3b2Stack>['roleService'];
  let roleVersion: ReturnType<typeof createUsrP3b2Stack>['roleVersion'];
  let membershipOps: ReturnType<typeof createUsrP3b1MembershipStack>['membershipOps'];

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    const stack = createUsrP3b2Stack(prisma);
    roleOps = stack.roleOps;
    roleService = stack.roleService;
    roleVersion = stack.roleVersion;
    membershipOps = createUsrP3b1MembershipStack(prisma).membershipOps;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const req = { ...defaultMaAuditReq, trustedInternalExecution: true as const };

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

  async function runContentionPair(
    first: () => Promise<unknown>,
    second: () => Promise<unknown>,
  ) {
    const results = await Promise.allSettled([first(), second()]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    expect(results.filter((r) => r.status === 'rejected').length).toBe(1);
    const denied = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(String(denied.reason?.message ?? denied.reason)).toMatch(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
  }

  it('RP19 — sole effective admin downgrade blocked on central role POST', async () => {
    const seeded = await seedP3b2WorkerContext(prisma, roleService, roleVersion);
    const adminRole = await findOrgRole(prisma, seeded.orgId, MembershipRole.ORG_ADMIN);
    await roleOps.changeMembershipRole(
      seeded.targetId,
      seeded.mem.id,
      { idempotencyKey: `rp19-setup-${randomUUID()}`, organizationRoleId: adminRole!.id },
      seeded.actorId,
      seeded.req,
    );
    expect(await countEffectiveOrgAdmins(prisma, seeded.orgId)).toBe(1);
    const workerRole = await findOrgRole(prisma, seeded.orgId, MembershipRole.WORKER);
    await expect(
      roleOps.changeMembershipRole(
        seeded.targetId,
        seeded.mem.id,
        { idempotencyKey: `rp19-${randomUUID()}`, organizationRoleId: workerRole!.id },
        seeded.actorId,
        seeded.req,
      ),
    ).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
  });

  it('RP21 — concurrent cross-target role downgrade contention', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    await runContentionPair(
      () =>
        roleOps.changeMembershipRole(
          memA.userId,
          memA.id,
          { idempotencyKey: `rp21-a-${randomUUID()}`, organizationRoleId: workerRole!.id },
          actorId,
          req,
        ),
      () =>
        roleOps.changeMembershipRole(
          memB.userId,
          memB.id,
          { idempotencyKey: `rp21-b-${randomUUID()}`, organizationRoleId: workerRole!.id },
          actorId,
          req,
        ),
    );
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
  });

  it('RP22 — concurrent central role change vs lifecycle suspend', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    await runContentionPair(
      () =>
        roleOps.changeMembershipRole(
          memA.userId,
          memA.id,
          { idempotencyKey: `rp22-role-${randomUUID()}`, organizationRoleId: workerRole!.id },
          actorId,
          req,
        ),
      () =>
        membershipOps.suspendMembership(
          memB.userId,
          memB.id,
          { idempotencyKey: `rp22-sus-${randomUUID()}` },
          actorId,
          req,
        ),
    );
  });

  it('RP23 — reversed winner order on cross-target role downgrade', async () => {
    const { orgId, actorId, memA, memB } = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    await runContentionPair(
      () =>
        roleOps.changeMembershipRole(
          memB.userId,
          memB.id,
          { idempotencyKey: `rp23-b-${randomUUID()}`, organizationRoleId: workerRole!.id },
          actorId,
          req,
        ),
      () =>
        roleOps.changeMembershipRole(
          memA.userId,
          memA.id,
          { idempotencyKey: `rp23-a-${randomUUID()}`, organizationRoleId: workerRole!.id },
          actorId,
          req,
        ),
    );
  });
});