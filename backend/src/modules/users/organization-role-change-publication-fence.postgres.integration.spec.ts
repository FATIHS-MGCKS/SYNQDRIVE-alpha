/**
 * W01 — role publication stale preview fence (PostgreSQL).
 */
import { randomUUID } from 'node:crypto';
import {
  BusinessType,
  MembershipRole,
  OrganizationRoleAssignmentMode,
  PrismaClient,
  UserStatus,
  UserPlatformRole,
} from '@prisma/client';
import { OrganizationRoleChangeService } from './organization-role-change.service';
import { OrganizationRoleService } from './organization-role.service';
import { OrganizationRoleVersionService } from './organization-role-version.service';
import { UserAccessAuditService } from './user-access-audit.service';
import { acquireCanonicalSecurityMutationLocks } from '@modules/auth/iam-security-mutation-concurrency';
import { createUsrP2PgIamStack } from './testing/usr-p2-pg-iam-stack.helper';
import { waitUntilOrgAdvisoryLockWaiters } from './testing/usr-p2-deterministic-concurrency.helper';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  USR_P3B2_PG_OPT_IN,
} from '@modules/platform-admin/testing/usr-p3b2-pg.harness';
import {
  assertUsrP3b1DisposableDb,
  seedActiveMembership,
} from '@modules/platform-admin/testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('OrganizationRoleChangeService publication fence (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let roleChange: OrganizationRoleChangeService;
  let roleService: OrganizationRoleService;
  let roleVersion: OrganizationRoleVersionService;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let prismaB: PrismaClient;

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    const p2 = createUsrP2PgIamStack(prisma, 'usr-p3b2-test');
    roleVersion = new OrganizationRoleVersionService(prisma as never);
    const audit = new UserAccessAuditService(prisma as never);
    roleService = new OrganizationRoleService(prisma as never, audit, roleVersion);
    roleChange = new OrganizationRoleChangeService(
      prisma as never,
      roleVersion,
      p2.sessionPolicy,
      audit,
    );
    roleOps = createUsrP3b2Stack(prisma).roleOps;
    jest
      .spyOn(UserAccessAuditService.prototype, 'record')
      .mockImplementation(() => Promise.resolve());
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  it('W01 — stale preview rejected after central reassignment off role', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.organization.create({
      data: { id: orgId, companyName: 'Pub fence org', businessType: BusinessType.RENTAL, status: 'ACTIVE' },
    });
    await prisma.user.createMany({
      data: [
        { id: actorId, email: `ma-${actorId}@t.test`, platformRole: UserPlatformRole.MASTER_ADMIN, status: UserStatus.ACTIVE },
        { id: targetId, email: `u-${targetId}@t.test`, platformRole: UserPlatformRole.USER, status: UserStatus.ACTIVE },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const mem = await prisma.organizationMembership.create({
      data: { userId: targetId, organizationId: orgId, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    const custom = await roleService.createRole(
      orgId,
      {
        name: 'Custom desk',
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: true } },
      },
      actorId,
    );
    await roleVersion.createApprovedVersion(orgId, custom.id, actorId, {
      changeReason: 'W01 fence seed',
    });
    await roleVersion.assignRoleToMembership(orgId, mem.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const preview = await roleChange.previewRoleChange(
      orgId,
      custom.id,
      { permissions: { bookings: { read: true, write: false } } },
      actorId,
    );
    expect(preview.followLatestCount).toBe(1);
    expect(preview.memberships.some((m) => m.willReceiveUpdate)).toBe(true);
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const { trustedInternalMaAuditReq } = await import(
      '@modules/platform-admin/testing/usr-p3b1-pg.harness'
    );
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `w01-reassign-${randomUUID()}`, organizationRoleId: workerRole!.id },
      actorId,
      trustedInternalMaAuditReq,
    );
    await expect(
      roleChange.applyRoleChange(
        orgId,
        custom.id,
        {
          previewHash: preview.previewHash,
          expectedRoleVersion: preview.currentVersionNumber,
          reason: 'W01 fence test',
          idempotencyKey: `w01-apply-${randomUUID()}`,
          changes: { permissions: { bookings: { read: true, write: false } } },
        },
        actorId,
      ),
    ).rejects.toThrow(/STALE_ROLE_PUBLICATION_PREVIEW|Preview hash mismatch|stale|preview/i);
    const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(after.organizationRoleId).toBe(workerRole!.id);
  });

  it('W01-D — newly assigned follow-latest member invalidates approved preview hash', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const u1 = randomUUID();
    const u2 = randomUUID();
    await prisma.organization.create({
      data: { id: orgId, companyName: 'Pub impact', businessType: BusinessType.RENTAL, status: 'ACTIVE' },
    });
    await prisma.user.createMany({
      data: [
        { id: actorId, email: `ma-${actorId}@t.test`, platformRole: UserPlatformRole.MASTER_ADMIN, status: UserStatus.ACTIVE },
        { id: u1, email: `u1-${u1}@t.test`, platformRole: UserPlatformRole.USER, status: UserStatus.ACTIVE },
        { id: u2, email: `u2-${u2}@t.test`, platformRole: UserPlatformRole.USER, status: UserStatus.ACTIVE },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const mem1 = await prisma.organizationMembership.create({
      data: { userId: u1, organizationId: orgId, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    const mem2 = await prisma.organizationMembership.create({
      data: { userId: u2, organizationId: orgId, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    const custom = await roleService.createRole(
      orgId,
      { name: 'Desk dual', membershipRole: MembershipRole.WORKER, permissions: { bookings: { read: true, write: true } } },
      actorId,
    );
    await roleVersion.createApprovedVersion(orgId, custom.id, actorId, { changeReason: 'W01-D' });
    await roleVersion.assignRoleToMembership(orgId, mem1.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const preview = await roleChange.previewRoleChange(
      orgId,
      custom.id,
      { permissions: { bookings: { read: true, write: false } } },
      actorId,
    );
    expect(preview.followLatestCount).toBe(1);
    await roleVersion.assignRoleToMembership(orgId, mem2.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    await expect(
      roleChange.applyRoleChange(
        orgId,
        custom.id,
        {
          previewHash: preview.previewHash,
          expectedRoleVersion: preview.currentVersionNumber,
          reason: 'W01-D stale impact',
          idempotencyKey: `w01d-${randomUUID()}`,
          changes: { permissions: { bookings: { read: true, write: false } } },
        },
        actorId,
      ),
    ).rejects.toThrow(/STALE_ROLE_PUBLICATION_PREVIEW|Preview hash mismatch|stale|preview/i);
  });

  it('W01-C — pinned conversion removes member from follow-latest apply set', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.organization.create({
      data: { id: orgId, companyName: 'Pub pinned', businessType: BusinessType.RENTAL, status: 'ACTIVE' },
    });
    await prisma.user.createMany({
      data: [
        { id: actorId, email: `ma-${actorId}@t.test`, platformRole: UserPlatformRole.MASTER_ADMIN, status: UserStatus.ACTIVE },
        { id: targetId, email: `u-${targetId}@t.test`, platformRole: UserPlatformRole.USER, status: UserStatus.ACTIVE },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const mem = await prisma.organizationMembership.create({
      data: { userId: targetId, organizationId: orgId, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    const custom = await roleService.createRole(
      orgId,
      { name: 'Desk pin', membershipRole: MembershipRole.WORKER, permissions: { bookings: { read: true, write: true } } },
      actorId,
    );
    const v1 = await roleVersion.createApprovedVersion(orgId, custom.id, actorId, { changeReason: 'W01-C' });
    await roleVersion.assignRoleToMembership(orgId, mem.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const preview = await roleChange.previewRoleChange(
      orgId,
      custom.id,
      { permissions: { bookings: { read: true, write: false } } },
      actorId,
    );
    await roleVersion.assignRoleToMembership(orgId, mem.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.PINNED_VERSION,
      pinnedRoleVersionId: v1.id,
    });
    await expect(
      roleChange.applyRoleChange(
        orgId,
        custom.id,
        {
          previewHash: preview.previewHash,
          expectedRoleVersion: preview.currentVersionNumber,
          reason: 'W01-C stale follow set',
          idempotencyKey: `w01c-${randomUUID()}`,
          changes: { permissions: { bookings: { read: true, write: false } } },
        },
        actorId,
      ),
    ).rejects.toThrow(/STALE_ROLE_PUBLICATION_PREVIEW|Preview hash mismatch|stale|preview/i);
    const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(after.permissions).not.toMatchObject({ bookings: { write: false } });
  });

  it('F01-A — reassignment under lock while publication apply waits', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.organization.create({
      data: { id: orgId, companyName: 'Pub race', businessType: BusinessType.RENTAL, status: 'ACTIVE' },
    });
    await prisma.user.createMany({
      data: [
        { id: actorId, email: `ma-${actorId}@t.test`, platformRole: UserPlatformRole.MASTER_ADMIN, status: UserStatus.ACTIVE },
        { id: targetId, email: `u-${targetId}@t.test`, platformRole: UserPlatformRole.USER, status: UserStatus.ACTIVE },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const mem = await prisma.organizationMembership.create({
      data: { userId: targetId, organizationId: orgId, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    const custom = await roleService.createRole(
      orgId,
      {
        name: 'Race desk',
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: true } },
      },
      actorId,
    );
    await roleVersion.createApprovedVersion(orgId, custom.id, actorId, { changeReason: 'F01-A' });
    await roleVersion.assignRoleToMembership(orgId, mem.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const changes = { permissions: { bookings: { read: true, write: false } } };
    const preview = await roleChange.previewRoleChange(orgId, custom.id, changes, actorId);
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const applyPromise = roleChange.applyRoleChange(
      orgId,
      custom.id,
      {
        previewHash: preview.previewHash,
        expectedRoleVersion: preview.currentVersionNumber,
        reason: 'F01-A race',
        idempotencyKey: `f01a-${randomUUID()}`,
        changes,
      },
      actorId,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await roleVersion.assignRoleToMembershipInTransaction(tx, {
          orgId,
          membershipId: mem.id,
          roleId: workerRole!.id,
          actorUserId: actorId,
          input: {},
        });
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await expect(applyPromise).rejects.toThrow(/STALE_ROLE_PUBLICATION_PREVIEW|Preview hash mismatch|stale|preview/i);
    const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(after.organizationRoleId).toBe(workerRole!.id);
  });

  it('F01-B — publication commits before competing reassignment', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.organization.create({
      data: { id: orgId, companyName: 'Pub first', businessType: BusinessType.RENTAL, status: 'ACTIVE' },
    });
    await prisma.user.createMany({
      data: [
        { id: actorId, email: `ma-${actorId}@t.test`, platformRole: UserPlatformRole.MASTER_ADMIN, status: UserStatus.ACTIVE },
        { id: targetId, email: `u-${targetId}@t.test`, platformRole: UserPlatformRole.USER, status: UserStatus.ACTIVE },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const mem = await prisma.organizationMembership.create({
      data: { userId: targetId, organizationId: orgId, role: MembershipRole.WORKER, status: 'ACTIVE' },
    });
    const custom = await roleService.createRole(
      orgId,
      {
        name: 'Pub first desk',
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: true } },
      },
      actorId,
    );
    await roleVersion.createApprovedVersion(orgId, custom.id, actorId, { changeReason: 'F01-B' });
    await roleVersion.assignRoleToMembership(orgId, mem.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const changes = { permissions: { bookings: { read: true, write: false } } };
    const preview = await roleChange.previewRoleChange(orgId, custom.id, changes, actorId);
    await roleChange.applyRoleChange(
      orgId,
      custom.id,
      {
        previewHash: preview.previewHash,
        expectedRoleVersion: preview.currentVersionNumber,
        reason: 'F01-B apply first',
        idempotencyKey: `f01b-${randomUUID()}`,
        changes,
      },
      actorId,
    );
    const published = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect((published.permissions as { bookings?: { write?: boolean } })?.bookings?.write).toBe(false);
    const workerRole = await findOrgRole(prisma, orgId, MembershipRole.WORKER);
    const { trustedInternalMaAuditReq } = await import(
      '@modules/platform-admin/testing/usr-p3b1-pg.harness'
    );
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `f01b-reassign-${randomUUID()}`, organizationRoleId: workerRole!.id },
      actorId,
      trustedInternalMaAuditReq,
    );
    const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(after.organizationRoleId).toBe(workerRole!.id);
  });

  it('F01-C — follow-latest membership id stable but security impact contract changes under lock', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.organization.create({
      data: { id: orgId, companyName: 'Impact drift', businessType: BusinessType.RENTAL, status: 'ACTIVE' },
    });
    await prisma.user.createMany({
      data: [
        { id: actorId, email: `ma-${actorId}@t.test`, platformRole: UserPlatformRole.MASTER_ADMIN, status: UserStatus.ACTIVE },
        { id: targetId, email: `u-${targetId}@t.test`, platformRole: UserPlatformRole.USER, status: UserStatus.ACTIVE },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const mem = await prisma.organizationMembership.create({
      data: {
        userId: targetId,
        organizationId: orgId,
        role: MembershipRole.WORKER,
        status: 'ACTIVE',
        permissions: { bookings: { read: true, write: true } },
      },
    });
    const custom = await roleService.createRole(
      orgId,
      {
        name: 'Impact drift desk',
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: true } },
      },
      actorId,
    );
    await roleVersion.createApprovedVersion(orgId, custom.id, actorId, { changeReason: 'F01-C' });
    await roleVersion.assignRoleToMembership(orgId, mem.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const changes = { permissions: { bookings: { read: true, write: false } } };
    const preview = await roleChange.previewRoleChange(orgId, custom.id, changes, actorId);
    const applyPromise = roleChange.applyRoleChange(
      orgId,
      custom.id,
      {
        previewHash: preview.previewHash,
        expectedRoleVersion: preview.currentVersionNumber,
        reason: 'F01-C impact drift',
        idempotencyKey: `f01c-${randomUUID()}`,
        changes,
      },
      actorId,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [targetId, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await tx.organizationMembership.update({
          where: { id: mem.id },
          data: {
            permissions: { bookings: { read: true, write: false, manage: true } },
            membershipVersion: { increment: 1 },
          },
        });
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await expect(applyPromise).rejects.toThrow(/STALE_ROLE_PUBLICATION_PREVIEW|stale|preview/i);
    const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect((after.permissions as { bookings?: { manage?: boolean } })?.bookings?.manage).toBe(true);
    expect((after.permissions as { bookings?: { write?: boolean } })?.bookings?.write).toBe(false);
  });

  it('F01-D — lifecycle mutation under lock refreshes publication last-admin fence', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const adminA = randomUUID();
    const adminB = randomUUID();
    await prisma.organization.create({
      data: { id: orgId, companyName: 'Last admin pub', businessType: BusinessType.RENTAL, status: 'ACTIVE' },
    });
    await prisma.user.createMany({
      data: [
        { id: actorId, email: `ma-${actorId}@t.test`, platformRole: UserPlatformRole.MASTER_ADMIN, status: UserStatus.ACTIVE },
        ...[adminA, adminB].map((id) => ({
          id,
          email: `adm-${id.slice(0, 6)}@t.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        })),
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const memA = await seedActiveMembership(prisma, orgId, adminA, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgId, adminB, MembershipRole.ORG_ADMIN);
    const custom = await roleService.createRole(
      orgId,
      {
        name: 'Admin desk',
        membershipRole: MembershipRole.ORG_ADMIN,
        permissions: { organization: { read: true, write: true, manage: true } },
      },
      actorId,
    );
    await roleVersion.createApprovedVersion(orgId, custom.id, actorId, { changeReason: 'F01-D' });
    await roleVersion.assignRoleToMembership(orgId, memA.id, custom.id, actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    const changes = {
      permissions: { organization: { read: true, write: false, manage: false } },
      membershipRole: MembershipRole.WORKER,
    };
    const preview = await roleChange.previewRoleChange(orgId, custom.id, changes, actorId);
    expect(preview.lastAdminRisk.atRisk).toBe(false);
    const applyPromise = roleChange.applyRoleChange(
      orgId,
      custom.id,
      {
        previewHash: preview.previewHash,
        expectedRoleVersion: preview.currentVersionNumber,
        reason: 'F01-D last admin race',
        idempotencyKey: `f01d-${randomUUID()}`,
        changes,
        stepUpConfirmed: preview.stepUp.required,
      },
      actorId,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [orgId],
          userIds: [adminA, adminB, actorId],
        });
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await tx.organizationMembership.update({
          where: { id: memB.id },
          data: { status: 'SUSPENDED', membershipVersion: { increment: 1 } },
        });
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await expect(applyPromise).rejects.toThrow(
      /last effective organization admin|STALE_ROLE_PUBLICATION_PREVIEW|security requirements changed/i,
    );
    const b = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    expect(b.status).toBe('SUSPENDED');
  });

  it('F01 — deleteRole ignores REMOVED membership on organizationRoleId', async () => {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const ghostId = randomUUID();
    await prisma.organization.create({
      data: { id: orgId, companyName: 'Removed ghost', businessType: BusinessType.RENTAL, status: 'ACTIVE' },
    });
    await prisma.user.createMany({
      data: [
        { id: actorId, email: `ma-${actorId}@t.test`, platformRole: UserPlatformRole.MASTER_ADMIN, status: UserStatus.ACTIVE },
        { id: ghostId, email: `g-${ghostId}@t.test`, platformRole: UserPlatformRole.USER, status: UserStatus.ACTIVE },
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const custom = await roleService.createRole(
      orgId,
      {
        name: 'Deletable',
        membershipRole: MembershipRole.WORKER,
        permissions: { bookings: { read: true, write: false } },
      },
      actorId,
    );
    await prisma.organizationMembership.create({
      data: {
        userId: ghostId,
        organizationId: orgId,
        role: MembershipRole.WORKER,
        status: 'REMOVED',
        organizationRoleId: custom.id,
      },
    });
    const deleted = await roleService.deleteRole(orgId, custom.id, actorId);
    expect(deleted.deleted).toBe(true);
    const role = await prisma.organizationRole.findUniqueOrThrow({ where: { id: custom.id } });
    expect(role.isActive).toBe(false);
  });
});