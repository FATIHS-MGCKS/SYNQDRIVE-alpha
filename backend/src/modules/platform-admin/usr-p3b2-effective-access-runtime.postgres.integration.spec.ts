/**
 * USR-P3B.2 — central role-access read vs PermissionsGuard runtime (S01, RP02).
 */
import { randomUUID } from 'node:crypto';
import {
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  MembershipPermissionOverrideEffect,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import {
  isModuleAccessAllowed,
  computeEffectiveAccess,
} from '@modules/users/policies/effective-access-engine';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  seedP3b2WorkerContext,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import { assertUsrP3b1DisposableDb, seedActiveMembership } from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 effective access runtime parity (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleService: ReturnType<typeof createUsrP3b2Stack>['roleService'];
  let roleVersion: ReturnType<typeof createUsrP3b2Stack>['roleVersion'];

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    const stack = createUsrP3b2Stack(prisma);
    roleOps = stack.roleOps;
    roleService = stack.roleService;
    roleVersion = stack.roleVersion;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('S01 — override row does not change runtime guard effective permissions', async () => {
    const { orgId, targetId, mem } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    await prisma.membershipPermissionOverride.create({
      data: {
        id: randomUUID(),
        organizationId: orgId,
        membershipId: mem.id,
        moduleKey: 'bookings',
        permissionLevel: 'manage',
        effect: MembershipPermissionOverrideEffect.ALLOW,
        actorUserId: targetId,
      },
    });
    const view = await roleOps.getMembershipRoleAccess(targetId, mem.id);
    expect(view.permissions.overridesEnforcedByRuntimeAuthority).toBe(false);
    expect(view.permissions.configuredOverrideProjection?.bookings?.manage).toBe(true);
    expect(view.permissions.runtimeGuardEffective?.bookings?.manage).not.toBe(true);

    const membership = await prisma.organizationMembership.findFirstOrThrow({
      where: { id: mem.id },
    });
    const guardAccess = computeEffectiveAccess({
      platformRole: UserPlatformRole.USER,
      membership: {
        role: membership.role,
        status: membership.status,
        organizationId: orgId,
        organizationRoleId: membership.organizationRoleId,
        permissions: membership.permissions,
        stationScope: membership.stationScope,
        stationIds: membership.stationIds,
        fieldAgentAccess: membership.fieldAgentAccess,
      },
      resourceContext: { organizationId: orgId },
    });
    expect(view.permissions.runtimeGuardEffective).toEqual(guardAccess.effectivePermissions);
    expect(isModuleAccessAllowed(guardAccess, 'bookings', 'manage')).toBe(false);
  });

  it('S01 — inactive organization marks configured vs usable access', async () => {
    const { orgId, targetId, mem } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    await prisma.organization.update({
      where: { id: orgId },
      data: { status: OrganizationStatus.SUSPENDED },
    });
    const view = await roleOps.getMembershipRoleAccess(targetId, mem.id);
    expect(view.permissions.usableAccess).toBe(false);
    expect(view.permissions.effective?.bookings?.read).toBeDefined();
  });

  it('RP02 — PermissionsGuard agrees with runtimeGuardEffective for active worker', async () => {
    const { orgId, targetId, mem } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const view = await roleOps.getMembershipRoleAccess(targetId, mem.id);
    const membership = await prisma.organizationMembership.findFirstOrThrow({ where: { id: mem.id } });
    const guardAccess = computeEffectiveAccess({
      platformRole: UserPlatformRole.USER,
      membership: {
        role: membership.role,
        status: 'ACTIVE',
        organizationId: orgId,
        permissions: membership.permissions,
      },
      resourceContext: { organizationId: orgId },
    });
    expect(isModuleAccessAllowed(guardAccess, 'bookings', 'read')).toBe(
      isModuleAccessAllowed(
        { ...guardAccess, effectivePermissions: view.permissions.runtimeGuardEffective ?? {} },
        'bookings',
        'read',
      ),
    );
    expect(view.permissions.runtimeGuardEffective?.bookings?.read).toBe(true);
  });
});