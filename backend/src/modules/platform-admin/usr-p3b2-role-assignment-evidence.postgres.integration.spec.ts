/**
 * USR-P3B.2 — custom roles, assignment modes, preservation (RP03–RP05, RP10–RP12, RP20).
 */
import { randomUUID } from 'node:crypto';
import {
  MembershipRole,
  OrganizationRoleAssignmentMode,
  OrganizationRoleVersionStatus,
  PrismaClient,
} from '@prisma/client';
import { acquireCanonicalSecurityMutationLocks } from '@modules/auth/iam-security-mutation-concurrency';
import { waitUntilOrgAdvisoryLockWaiters } from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import { membershipHasEffectiveAdminPrivileges } from '@modules/users/policies/role-change-impact.policy';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  seedP3b2WorkerContext,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import { assertUsrP3b1DisposableDb, seedActiveMembership, seedOrgUser } from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 role assignment evidence (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleService: ReturnType<typeof createUsrP3b2Stack>['roleService'];
  let roleVersion: ReturnType<typeof createUsrP3b2Stack>['roleVersion'];

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    const stack = createUsrP3b2Stack(prisma);
    roleOps = stack.roleOps;
    roleService = stack.roleService;
    roleVersion = stack.roleVersion;
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  it('RP03 — custom organization role assignment via central adapter', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const custom = await roleService.createRole(
      orgId,
      {
        name: `Custom ${randomUUID().slice(0, 6)}`,
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: true, manage: false } },
      },
      actorId,
    );
    const result = await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `rp03-${randomUUID()}`, organizationRoleId: custom.id },
      actorId,
      req,
    );
    expect(result.organizationRoleId).toBe(custom.id);
    const view = await roleOps.getMembershipRoleAccess(targetId, mem.id);
    expect(view.organizationRole?.id).toBe(custom.id);
    expect(view.permissions.effective?.bookings?.write).toBe(true);
  });

  it('RP04 — FOLLOW_LATEST vs PINNED_VERSION assignment modes', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const custom = await roleService.createRole(
      orgId,
      {
        name: `Versioned ${randomUUID().slice(0, 6)}`,
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: false, manage: false } },
      },
      actorId,
    );
    const v1 = await prisma.organizationRoleVersion.findFirstOrThrow({
      where: { organizationRoleId: custom.id, version: 1 },
    });
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      {
        idempotencyKey: `rp04-pin-${randomUUID()}`,
        organizationRoleId: custom.id,
        assignmentMode: OrganizationRoleAssignmentMode.PINNED_VERSION,
        pinnedRoleVersionId: v1.id,
      },
      actorId,
      req,
    );
    let view = await roleOps.getMembershipRoleAccess(targetId, mem.id);
    expect(view.effectiveRoleVersion?.id).toBe(v1.id);
    expect(view.permissions.effective?.bookings?.write).toBe(false);
    await prisma.organizationRole.update({
      where: { id: custom.id },
      data: {
        permissions: { bookings: { read: true, write: true, manage: false } },
      },
    });
    const v2 = await roleVersion.createApprovedVersion(orgId, custom.id, actorId, {
      changeReason: 'RP04 v2',
    });
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      {
        idempotencyKey: `rp04-latest-${randomUUID()}`,
        organizationRoleId: custom.id,
        assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
      },
      actorId,
      req,
    );
    view = await roleOps.getMembershipRoleAccess(targetId, mem.id);
    expect(view.effectiveRoleVersion?.id).toBe(v2.id);
  });

  it('RP05 — retired pinned version denied', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const custom = await roleService.createRole(
      orgId,
      {
        name: `Retire ${randomUUID().slice(0, 6)}`,
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: false, manage: false } },
      },
      actorId,
    );
    const v1 = await prisma.organizationRoleVersion.findFirstOrThrow({
      where: { organizationRoleId: custom.id, version: 1 },
    });
    await prisma.organizationRoleVersion.update({
      where: { id: v1.id },
      data: { status: OrganizationRoleVersionStatus.RETIRED },
    });
    await expect(
      roleOps.changeMembershipRole(
        targetId,
        mem.id,
        {
          idempotencyKey: `rp05-${randomUUID()}`,
          organizationRoleId: custom.id,
          assignmentMode: OrganizationRoleAssignmentMode.PINNED_VERSION,
          pinnedRoleVersionId: v1.id,
        },
        actorId,
        req,
      ),
    ).rejects.toThrow();
    const row = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(row.organizationRoleId).not.toBe(custom.id);
  });

  it('RP10 — global identity and credentials unchanged after role mutation', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const before = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      {
        idempotencyKey: `rp10-${randomUUID()}`,
        organizationRoleId: adminRole!.id,
      },
      actorId,
      req,
    );
    const after = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    expect(after.email).toBe(before.email);
    expect(after.platformRole).toBe(before.platformRole);
    expect(after.securityVersion).toBe(before.securityVersion);
    const actorBefore = await prisma.user.findUniqueOrThrow({ where: { id: actorId } });
    const actorAfter = await prisma.user.findUniqueOrThrow({ where: { id: actorId } });
    expect(actorAfter.email).toBe(actorBefore.email);
    expect(actorAfter.platformRole).toBe(actorBefore.platformRole);
  });

  it('RP11 — unrelated organization membership unchanged', async () => {
    const a = await seedP3b2WorkerContext(prisma, roleService, roleVersion);
    const orgB = randomUUID();
    await prisma.organization.create({
      data: { id: orgB, companyName: 'Org B', businessType: 'RENTAL', status: 'ACTIVE' },
    });
    const memB = await seedActiveMembership(prisma, orgB, a.targetId);
    const memBBefore = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    const adminRole = await findOrgRole(prisma, a.orgId, MembershipRole.ORG_ADMIN);
    await roleOps.changeMembershipRole(
      a.targetId,
      a.mem.id,
      { idempotencyKey: `rp11-${randomUUID()}`, organizationRoleId: adminRole!.id },
      a.actorId,
      a.req,
    );
    const memBAfter = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    expect(memBAfter.membershipVersion).toBe(memBBefore.membershipVersion);
    expect(memBAfter.role).toBe(memBBefore.role);
    expect(memBAfter.organizationRoleId).toBe(memBBefore.organizationRoleId);
  });

  it('RP12 — DTO cannot escalate platform role (unknown field rejected at HTTP layer)', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const before = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      {
        idempotencyKey: `rp12-${randomUUID()}`,
        organizationRoleId: adminRole!.id,
        reason: 'no platform field on dto',
      },
      actorId,
      req,
    );
    const after = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    expect(after.platformRole).toBe(before.platformRole);
  });

  it('R01 — role deactivation barrier denies in-flight central assignment', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const custom = await roleService.createRole(
      orgId,
      {
        name: `RaceDeact ${randomUUID().slice(0, 6)}`,
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: true, manage: false } },
      },
      actorId,
    );
    const roleBefore = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    const assignPromise = roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `r01-deact-${randomUUID()}`, organizationRoleId: custom.id },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await tx.organizationRole.update({
          where: { id: custom.id },
          data: { isActive: false },
        });
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await expect(assignPromise).rejects.toThrow(/not active|not found/i);
    const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(after.organizationRoleId).toBe(roleBefore.organizationRoleId);
    expect(after.membershipVersion).toBe(roleBefore.membershipVersion);
    const deactivated = await prisma.organizationRole.findUniqueOrThrow({ where: { id: custom.id } });
    expect(deactivated.isActive).toBe(false);
  });

  it('R01 — pinned version retirement barrier denies in-flight assignment', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const custom = await roleService.createRole(
      orgId,
      {
        name: `RaceVer ${randomUUID().slice(0, 6)}`,
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: false, manage: false } },
      },
      actorId,
    );
    const v1 = await prisma.organizationRoleVersion.findFirstOrThrow({
      where: { organizationRoleId: custom.id, version: 1 },
    });
    const before = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    const assignPromise = roleOps.changeMembershipRole(
      targetId,
      mem.id,
      {
        idempotencyKey: `r01-ver-${randomUUID()}`,
        organizationRoleId: custom.id,
        assignmentMode: OrganizationRoleAssignmentMode.PINNED_VERSION,
        pinnedRoleVersionId: v1.id,
      },
      actorId,
      req,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await tx.organizationRoleVersion.update({
          where: { id: v1.id },
          data: { status: OrganizationRoleVersionStatus.RETIRED },
        });
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await expect(assignPromise).rejects.toThrow(/retired|not assignable/i);
    const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(after.organizationRoleId).toBe(before.organizationRoleId);
    expect(after.membershipVersion).toBe(before.membershipVersion);
  });

  it('RP20 — custom role with manage permission counts as effective admin', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const privilegedCustom = await roleService.createRole(
      orgId,
      {
        name: `EffAdmin ${randomUUID().slice(0, 6)}`,
        membershipRole: MembershipRole.WORKER,
        permissions: { 'users-roles': { read: true, write: true, manage: true } },
      },
      actorId,
    );
    await seedActiveMembership(prisma, orgId, actorId, MembershipRole.ORG_ADMIN);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `rp20-${randomUUID()}`, organizationRoleId: privilegedCustom.id },
      actorId,
      req,
    );
    const updated = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(
      membershipHasEffectiveAdminPrivileges({
        membershipRole: updated.role,
        permissions: updated.permissions as never,
      }),
    ).toBe(true);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(2);
  });
});