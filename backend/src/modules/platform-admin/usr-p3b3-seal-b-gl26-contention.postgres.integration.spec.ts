/**
 * USR-P3B.3 SEAL-B — B03 GL26 deterministic global lifecycle lock contention (PAIR A–E).
 */
import { randomUUID } from 'node:crypto';
import {
  BusinessType,
  MembershipRole,
  OrganizationStatus,
  OrganizationRoleAssignmentMode,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { acquireOrgSessionWriteLock } from '@modules/auth/refresh-token-session-concurrency';
import { OrganizationRoleChangeService } from '@modules/users/organization-role-change.service';
import { UserAccessAuditService } from '@modules/users/user-access-audit.service';
import { createUsrP2PgIamStack } from '@modules/users/testing/usr-p2-pg-iam-stack.helper';
import { waitUntilOrgAdvisoryLockWaiters } from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
} from './testing/usr-p3b2-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B GL26 contention (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let lifecycle: ReturnType<typeof createUsrP3b3Stack>['globalAccountLifecycle'];
  let membershipOps: ReturnType<typeof createUsrP3b3Stack>['membershipOps'];
  let roleService: ReturnType<typeof createUsrP3b3Stack>['roleService'];
  let roleChange: OrganizationRoleChangeService;
  let p3b2: ReturnType<typeof createUsrP3b2Stack>;
  const req = trustedInternalMaAuditReq;

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3b2DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    const stack = createUsrP3b3Stack(prisma);
    lifecycle = stack.globalAccountLifecycle;
    membershipOps = stack.membershipOps;
    roleService = stack.roleService;
    p3b2 = createUsrP3b2Stack(prisma);
    const p2 = createUsrP2PgIamStack(prisma, 'usr-p3b3-seal-b-gl26');
    const audit = new UserAccessAuditService(prisma as never);
    roleChange = new OrganizationRoleChangeService(
      prisma as never,
      p3b2.roleVersion,
      p2.sessionPolicy,
      audit,
    );
    jest.spyOn(UserAccessAuditService.prototype, 'record').mockImplementation(() => Promise.resolve());
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
    jest.restoreAllMocks();
  });

  async function seedTargetOrg() {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'GL26 contention',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await prisma.user.createMany({
      data: [
        {
          id: actorId,
          email: `ma-${actorId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        {
          id: targetId,
          email: `tgt-${targetId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    const mem = await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    return { orgId, actorId, targetId, mem };
  }

  it('B03 PAIR A — org advisory holder blocks global suspend until waiter proof', async () => {
    const { orgId, actorId, targetId } = await seedTargetOrg();
    let globalMayStart: () => void = () => undefined;
    const globalAdmission = new Promise<void>((resolve) => {
      globalMayStart = resolve;
    });
    const holder = prisma.$transaction(
      async (tx) => {
        await acquireOrgSessionWriteLock(tx, orgId);
        globalMayStart();
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await new Promise((r) => setTimeout(r, 100));
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await globalAdmission;
    const globalPromise = lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b03a-global-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await Promise.all([globalPromise, holder]);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
      UserStatus.SUSPENDED,
    );
  });

  it('B03 PAIR B — global suspend commits before membership assign', async () => {
    const { orgId, actorId, targetId } = await seedTargetOrg();
    await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b03b-global-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const orgNew = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgNew,
        companyName: 'B03 late assign',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await expect(
      membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: `b03b-assign-${randomUUID()}`,
          organizationId: orgNew,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_NOT_ACTIVE' } });
  });

  it('B03 PAIR C — membership suspend commits before global suspend (reversed winner order)', async () => {
    const { orgId, actorId, targetId, mem } = await seedTargetOrg();
    const spareId = randomUUID();
    await prisma.user.create({
      data: {
        id: spareId,
        email: `sp-${spareId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await seedActiveMembership(prisma, orgId, spareId, MembershipRole.ORG_ADMIN);
    await membershipOps.suspendMembership(
      targetId,
      mem.id,
      { idempotencyKey: `b03c-mem-${randomUUID()}` },
      actorId,
      req,
    );
    await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b03c-global-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
      UserStatus.SUSPENDED,
    );
    expect(
      (await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } })).status,
    ).toBe('SUSPENDED');
  });

  it('B03 PAIR D — membership suspend on user A concurrently with global suspend on user B', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const userA = randomUUID();
    const userB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'PAIR D',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await prisma.user.createMany({
      data: [
        {
          id: actorId,
          email: `ma-${actorId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        ...[userA, userB].map((id) => ({
          id,
          email: `u-${id.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        })),
      ],
    });
    const spareD = randomUUID();
    await prisma.user.create({
      data: {
        id: spareD,
        email: `spare-d-${spareD.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await seedActiveMembership(prisma, orgId, spareD, MembershipRole.ORG_ADMIN);
    const memA = await seedActiveMembership(prisma, orgId, userA, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgId, userB, MembershipRole.WORKER);

    await Promise.all([
      membershipOps.suspendMembership(
        userA,
        memA.id,
        { idempotencyKey: `b03d-mem-${randomUUID()}` },
        actorId,
        req,
      ),
      lifecycle.suspendGlobalAccount(
        userB,
        { idempotencyKey: `b03d-global-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
    ]);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: userB } })).status).toBe(UserStatus.SUSPENDED);
    expect(
      (await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } })).status,
    ).toBe('ACTIVE');
  });

  it('B03 PAIR E — role publication contends with global suspend (P3B2 publication)', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'PAIR E pub',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await prisma.user.createMany({
      data: [
        {
          id: actorId,
          email: `ma-${actorId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        {
          id: targetId,
          email: `u-${targetId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const mem = await prisma.organizationMembership.create({
      data: { userId: targetId, organizationId: orgId, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    const custom = await roleService.createRole(
      orgId,
      {
        name: 'SEAL-B desk',
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: true } },
      },
      actorId,
    );
    await p3b2.roleVersion.createApprovedVersion(orgId, custom.id, actorId, { changeReason: 'B03E' });
    await p3b2.roleVersion.assignRoleToMembership(orgId, mem.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const changes = { permissions: { bookings: { read: true, write: false } } };
    const preview = await roleChange.previewRoleChange(orgId, custom.id, changes, actorId);
    await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b03e-global-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    await expect(
      p3b2.roleOps.changeMembershipRole(
        targetId,
        mem.id,
        { idempotencyKey: `b03e-role-${randomUUID()}`, organizationRoleId: workerRole!.id },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_NOT_ACTIVE' } });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(
      UserStatus.SUSPENDED,
    );
  });
});