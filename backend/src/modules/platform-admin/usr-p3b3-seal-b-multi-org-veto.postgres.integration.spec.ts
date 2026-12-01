/**
 * USR-P3B.3 SEAL-B — B02 multi-organization last-effective-admin veto.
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
import { LAST_ORG_ADMIN_MESSAGE } from '@shared/auth/permission.constants';
import { membershipHasEffectiveAdminPrivileges } from '@modules/users/policies/role-change-impact.policy';
import { OrganizationRoleVersionService } from '@modules/users/organization-role-version.service';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  decodeAccessToken,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  issueOrgBoundSession,
  seedActiveMembership,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B multi-org veto (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let stack: ReturnType<typeof createUsrP3b3Stack>;
  let roleVersion: OrganizationRoleVersionService;
  let platformPermissions: PlatformPermissionService;
  const req = trustedInternalMaAuditReq;

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    stack = createUsrP3b3Stack(prisma);
    roleVersion = new OrganizationRoleVersionService(prisma as never);
    platformPermissions = new PlatformPermissionService(prisma as never);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function seedSoleAdminTwoOrgs() {
    const actorId = randomUUID();
    const targetId = randomUUID();
    const orgA = randomUUID();
    const orgB = randomUUID();
    const email = `b02-${targetId.slice(0, 8)}@example.test`;
    await prisma.organization.createMany({
      data: [
        { id: orgA, companyName: 'B02 Org A', businessType: BusinessType.RENTAL, status: OrganizationStatus.ACTIVE },
        { id: orgB, companyName: 'B02 Org B', businessType: BusinessType.RENTAL, status: OrganizationStatus.ACTIVE },
      ],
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
          email,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    const memA = await seedActiveMembership(prisma, orgA, targetId, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgB, targetId, MembershipRole.ORG_ADMIN);
    return { actorId, targetId, orgA, orgB, email, memA, memB };
  }

  it('B02 — multi-org sole effective admin veto preserves org-bound sessions on deny', async () => {
    const { actorId, targetId, orgA, orgB, email, memA, memB } = await seedSoleAdminTwoOrgs();
    const sessionA = await issueOrgBoundSession(stack.p2.refresh, {
      userId: targetId,
      email,
      organizationId: orgA,
      membershipId: memA.id,
      membershipVersion: memA.membershipVersion,
    });
    const sessionB = await issueOrgBoundSession(stack.p2.refresh, {
      userId: targetId,
      email,
      organizationId: orgB,
      membershipId: memB.id,
      membershipVersion: memB.membershipVersion,
    });

    await expect(
      stack.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `b02-veto-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));

    await expect(
      stack.globalAccountLifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: `b02-veto-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));

    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status).toBe(UserStatus.ACTIVE);
    await stack.p2.authority.validateAccessJwt(decodeAccessToken(sessionA.accessToken) as never);
    await stack.p2.authority.validateAccessJwt(decodeAccessToken(sessionB.accessToken) as never);
  });

  it('B02b — custom effective-admin role triggers same multi-org veto', async () => {
    const actorId = randomUUID();
    const targetId = randomUUID();
    const orgA = randomUUID();
    const orgB = randomUUID();
    await prisma.organization.createMany({
      data: [
        { id: orgA, companyName: 'B02 custom A', businessType: BusinessType.RENTAL, status: OrganizationStatus.ACTIVE },
        { id: orgB, companyName: 'B02 custom B', businessType: BusinessType.RENTAL, status: OrganizationStatus.ACTIVE },
      ],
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
          email: `b02c-${targetId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await stack.roleService.ensureDefaultRoles(orgA, actorId);
    await stack.roleService.ensureDefaultRoles(orgB, actorId);
    const customA = await stack.roleService.createRole(
      orgA,
      {
        name: 'Eff desk A',
        membershipRole: MembershipRole.WORKER,
        permissions: { 'users-roles': { read: true, write: true, manage: true } },
      },
      actorId,
    );
    const customB = await stack.roleService.createRole(
      orgB,
      {
        name: 'Eff desk B',
        membershipRole: MembershipRole.WORKER,
        permissions: { 'users-roles': { read: true, write: true, manage: true } },
      },
      actorId,
    );
    const memA = await prisma.organizationMembership.create({
      data: { userId: targetId, organizationId: orgA, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    const memB = await prisma.organizationMembership.create({
      data: { userId: targetId, organizationId: orgB, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    await roleVersion.createApprovedVersion(orgA, customA.id, actorId, { changeReason: 'B02b' });
    await roleVersion.createApprovedVersion(orgB, customB.id, actorId, { changeReason: 'B02b' });
    await roleVersion.assignRoleToMembership(orgA, memA.id, customA.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    await roleVersion.assignRoleToMembership(orgB, memB.id, customB.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const rowA = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memA.id } });
    expect(
      membershipHasEffectiveAdminPrivileges({
        membershipRole: rowA.role,
        permissions: rowA.permissions as never,
      }),
    ).toBe(true);

    await expect(
      stack.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `b02b-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
  });

  async function seedAsymmetricLastAdminFixture() {
    const actorId = randomUUID();
    const targetId = randomUUID();
    const spareA = randomUUID();
    const orgA = randomUUID();
    const orgB = randomUUID();
    await prisma.organization.createMany({
      data: [
        { id: orgA, companyName: 'B02 asym A', businessType: BusinessType.RENTAL, status: OrganizationStatus.ACTIVE },
        { id: orgB, companyName: 'B02 asym B', businessType: BusinessType.RENTAL, status: OrganizationStatus.ACTIVE },
      ],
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
        {
          id: spareA,
          email: `spare-a-${spareA.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    const memA = await seedActiveMembership(prisma, orgA, targetId, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgB, targetId, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgA, spareA, MembershipRole.ORG_ADMIN);
    return { actorId, targetId, orgA, orgB, memA, memB };
  }

  it('B02d — org A spare admin / org B sole-admin veto snapshots preserved', async () => {
    const { actorId, targetId, memA, memB } = await seedAsymmetricLastAdminFixture();
    const userSnap = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true, platformRole: true },
    });
    const memASnap = await prisma.organizationMembership.findUniqueOrThrow({
      where: { id: memA.id },
      select: { role: true, status: true, membershipVersion: true },
    });
    const memBSnap = await prisma.organizationMembership.findUniqueOrThrow({
      where: { id: memB.id },
      select: { role: true, status: true, membershipVersion: true },
    });

    await expect(
      stack.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `b02d-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));

    expect(
      await prisma.user.findUniqueOrThrow({
        where: { id: targetId },
        select: { status: true, securityVersion: true, sessionVersion: true, platformRole: true },
      }),
    ).toEqual(userSnap);
    expect(
      await prisma.organizationMembership.findUniqueOrThrow({
        where: { id: memA.id },
        select: { role: true, status: true, membershipVersion: true },
      }),
    ).toEqual(memASnap);
    expect(
      await prisma.organizationMembership.findUniqueOrThrow({
        where: { id: memB.id },
        select: { role: true, status: true, membershipVersion: true },
      }),
    ).toEqual(memBSnap);
  });

  it('B02c — spare admins in both orgs enable governed global deactivate', async () => {
    const { actorId, targetId, orgA, orgB, memA, memB } = await seedSoleAdminTwoOrgs();
    const spareA = randomUUID();
    const spareB = randomUUID();
    await prisma.user.createMany({
      data: [spareA, spareB].map((id) => ({
        id,
        email: `spare-${id.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.ACTIVE,
      })),
    });
    await seedActiveMembership(prisma, orgA, spareA, MembershipRole.ORG_ADMIN);
    await seedActiveMembership(prisma, orgB, spareB, MembershipRole.ORG_ADMIN);

    const result = await stack.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `b02c-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(result.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
    expect(
      (await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memA.id } })).role,
    ).toBe(MembershipRole.ORG_ADMIN);
    expect(
      (await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } })).role,
    ).toBe(MembershipRole.ORG_ADMIN);
  });

  it('B02e — canonical MASTER_BILLING grant race during global deactivate admission', async () => {
    const actorId = randomUUID();
    const delegateId = randomUUID();
    await prisma.user.createMany({
      data: [
        {
          id: actorId,
          email: `ma-${actorId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        {
          id: delegateId,
          email: `delegate-${delegateId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    const deactivatePromise = stack.globalAccountLifecycle.deactivateGlobalAccount(
      delegateId,
      { idempotencyKey: `b02e-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    const grantPromise = platformPermissions.grantMasterBilling(delegateId, actorId);
    const [deaResult, grantResult] = await Promise.allSettled([deactivatePromise, grantPromise]);
    const fulfilled = [deaResult, grantResult].filter((r) => r.status === 'fulfilled');
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);
    if (deaResult.status === 'fulfilled') {
      expect(deaResult.value.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
      if (grantResult.status === 'fulfilled') {
        expect(grantResult.value.granted).toBe(true);
      }
    }
    const grants = await prisma.userPlatformPermissionGrant.count({
      where: { userId: delegateId, revokedAt: null },
    });
    expect(grants).toBeLessThanOrEqual(1);
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: delegateId },
      select: { status: true },
    });
    if (user.status === UserStatus.INACTIVE) {
      expect(await platformPermissions.hasActiveMasterBillingGrant(delegateId)).toBe(false);
    }
  });
});