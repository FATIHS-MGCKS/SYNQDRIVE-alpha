/**
 * USR-P3B.2 — central membership role change + effective access read (PostgreSQL).
 */
import { randomUUID } from 'node:crypto';
import {
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  PrismaClient,
} from '@prisma/client';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import {
  assertUsrP3b1DisposableDb,
  defaultMaAuditReq,
  seedActiveMembership,
  seedOrgUser,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 central roles (PostgreSQL)', () => {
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

  const req = defaultMaAuditReq;

  async function seedWorkerWithMembership() {
    const seed = await seedOrgUser(prisma);
    await roleService.ensureDefaultRoles(seed.orgId, seed.actorId);
    let mem = await seedActiveMembership(prisma, seed.orgId, seed.targetId);
    const workerRole = await prisma.organizationRole.findFirst({
      where: {
        organizationId: seed.orgId,
        membershipRole: MembershipRole.WORKER,
        isActive: true,
      },
    });
    expect(workerRole).toBeTruthy();
    await roleVersion.assignRoleToMembership(seed.orgId, mem.id, workerRole!.id, seed.actorId);
    mem = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    return { ...seed, mem, workerRoleId: workerRole!.id };
  }

  it('RP01 — authorized role change on active membership', async () => {
    const { orgId, actorId, targetId, mem, workerRoleId } = await seedWorkerWithMembership();
    const adminRole = await prisma.organizationRole.findFirst({
      where: { organizationId: orgId, membershipRole: MembershipRole.ORG_ADMIN, isActive: true },
    });
    expect(adminRole).toBeTruthy();
    const result = await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      {
        idempotencyKey: `rp01-${randomUUID()}`,
        organizationRoleId: adminRole!.id,
      },
      actorId,
      req,
    );
    expect(result.idempotentReplay).toBe(false);
    expect(result.organizationRoleId).toBe(adminRole!.id);
    const updated = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(updated.organizationRoleId).toBe(adminRole!.id);
    expect(updated.role).toBe(MembershipRole.ORG_ADMIN);
    expect(updated.membershipVersion).toBeGreaterThan(mem.membershipVersion ?? 0);
  });

  it('RP02 — authoritative role and effective-permission read', async () => {
    const { targetId, mem, workerRoleId } = await seedWorkerWithMembership();
    const view = await roleOps.getMembershipRoleAccess(targetId, mem.id);
    expect(view.membership.status).toBe(MembershipStatus.ACTIVE);
    expect(view.organizationRole?.id).toBe(workerRoleId);
    expect(view.permissions.configured).toBeTruthy();
    expect(view.permissions.effective).toBeTruthy();
    expect(view.permissions.usableAccess).toBe(true);
    expect(view.assignmentHistory.length).toBeGreaterThanOrEqual(0);
  });

  it('RP07 — cross-user membership substitution denied', async () => {
    const a = await seedWorkerWithMembership();
    const b = await seedWorkerWithMembership();
    const adminRole = await prisma.organizationRole.findFirst({
      where: { organizationId: a.orgId, membershipRole: MembershipRole.ORG_ADMIN, isActive: true },
    });
    await expect(
      roleOps.changeMembershipRole(
        a.targetId,
        b.mem.id,
        { idempotencyKey: `rp07-${randomUUID()}`, organizationRoleId: adminRole!.id },
        a.actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'MEMBERSHIP_USER_MISMATCH' } });
  });

  it('RP08 — non-active membership denied', async () => {
    const { orgId, actorId, targetId, mem } = await seedWorkerWithMembership();
    const adminRole = await prisma.organizationRole.findFirst({
      where: { organizationId: orgId, membershipRole: MembershipRole.ORG_ADMIN, isActive: true },
    });
    await prisma.organizationMembership.update({
      where: { id: mem.id },
      data: { status: MembershipStatus.SUSPENDED },
    });
    await expect(
      roleOps.changeMembershipRole(
        targetId,
        mem.id,
        { idempotencyKey: `rp08-${randomUUID()}`, organizationRoleId: adminRole!.id },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'MEMBERSHIP_ROLE_CHANGE_BLOCKED' } });
  });

  it('RP06 — cross-organization role substitution denied', async () => {
    const a = await seedWorkerWithMembership();
    const b = await seedWorkerWithMembership();
    const foreignAdmin = await prisma.organizationRole.findFirst({
      where: { organizationId: b.orgId, membershipRole: MembershipRole.ORG_ADMIN, isActive: true },
    });
    await expect(
      roleOps.changeMembershipRole(
        a.targetId,
        a.mem.id,
        { idempotencyKey: `rp06-${randomUUID()}`, organizationRoleId: foreignAdmin!.id },
        a.actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'ORGANIZATION_ROLE_NOT_FOUND' } });
  });

  it('RP09 — organization status admission enforced', async () => {
    const { orgId, actorId, targetId, mem } = await seedWorkerWithMembership();
    const adminRole = await prisma.organizationRole.findFirst({
      where: { organizationId: orgId, membershipRole: MembershipRole.ORG_ADMIN, isActive: true },
    });
    await prisma.organization.update({
      where: { id: orgId },
      data: { status: OrganizationStatus.ARCHIVED },
    });
    await expect(
      roleOps.changeMembershipRole(
        targetId,
        mem.id,
        { idempotencyKey: `rp09-${randomUUID()}`, organizationRoleId: adminRole!.id },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
  });

  it('RP26 — changed-payload idempotency conflict', async () => {
    const { orgId, actorId, targetId, mem } = await seedWorkerWithMembership();
    const adminRole = await prisma.organizationRole.findFirst({
      where: { organizationId: orgId, membershipRole: MembershipRole.ORG_ADMIN, isActive: true },
    });
    const workerRole = await prisma.organizationRole.findFirst({
      where: { organizationId: orgId, membershipRole: MembershipRole.WORKER, isActive: true },
    });
    const key = `rp26-${randomUUID()}`;
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: key, organizationRoleId: adminRole!.id },
      actorId,
      req,
    );
    await expect(
      roleOps.changeMembershipRole(
        targetId,
        mem.id,
        { idempotencyKey: key, organizationRoleId: workerRole!.id },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'OPERATION_IDEMPOTENCY_CONFLICT' } });
  });

  it('RP25 — immutable idempotent replay', async () => {
    const { orgId, actorId, targetId, mem } = await seedWorkerWithMembership();
    const adminRole = await prisma.organizationRole.findFirst({
      where: { organizationId: orgId, membershipRole: MembershipRole.ORG_ADMIN, isActive: true },
    });
    const dto = {
      idempotencyKey: `rp25-${randomUUID()}`,
      organizationRoleId: adminRole!.id,
    };
    const first = await roleOps.changeMembershipRole(targetId, mem.id, dto, actorId, req);
    const second = await roleOps.changeMembershipRole(targetId, mem.id, dto, actorId, req);
    expect(second.idempotentReplay).toBe(true);
    expect(second.assignmentId).toBe(first.assignmentId);
    expect(second.membershipVersion).toBe(first.membershipVersion);
  });
});