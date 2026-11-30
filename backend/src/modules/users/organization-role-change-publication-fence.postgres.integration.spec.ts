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
import { createUsrP2PgIamStack } from './testing/usr-p2-pg-iam-stack.helper';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  USR_P3B2_PG_OPT_IN,
} from '@modules/platform-admin/testing/usr-p3b2-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('OrganizationRoleChangeService publication fence (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let roleChange: OrganizationRoleChangeService;
  let roleService: OrganizationRoleService;
  let roleVersion: OrganizationRoleVersionService;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    prisma = new PrismaClient();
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
});