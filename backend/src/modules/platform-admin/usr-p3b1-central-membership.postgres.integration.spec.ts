/**
 * USR-P3B.1 — central Master Admin membership mutations (PostgreSQL).
 *
 * RUN: USR_P3B1_CENTRAL_MEMBERSHIP_PG=1 DATABASE_URL=postgresql://...@127.0.0.1:5432/usr_p2_... \
 *   npx jest usr-p3b1-central-membership.postgres.integration.spec --runInBand
 */
import { randomUUID } from 'node:crypto';
import {
  BusinessType,
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { MasterSecurityMembershipService } from './master-security-membership.service';
import { createUsrP3a3IdentityPgStack } from '@modules/users/testing/usr-p3a3-identity-pg-stack.helper';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import { OrganizationRoleService } from '@modules/users/organization-role.service';
import { OrganizationRoleVersionService } from '@modules/users/organization-role-version.service';

const OPT_IN = 'USR_P3B1_CENTRAL_MEMBERSHIP_PG';
const run = process.env[OPT_IN] === '1';

function assertDisposableDb(): void {
  const url = process.env.DATABASE_URL ?? '';
  let host = '';
  try {
    host = new URL(url.replace(/^postgres:/, 'postgresql:')).hostname;
  } catch {
    throw new Error('DATABASE_URL must be a valid postgres URL');
  }
  const dbName = url.split('/').pop()?.split('?')[0] ?? '';
  if (!['127.0.0.1', 'localhost'].includes(host) || !/^usr_p2_[a-z0-9_]+$/.test(dbName)) {
    throw new Error('DATABASE_URL must target disposable loopback usr_p2_* test DB');
  }
}

async function seedOrgUser(
  prisma: PrismaClient,
  opts?: { orgStatus?: OrganizationStatus; userStatus?: UserStatus },
) {
  const orgId = randomUUID();
  const actorId = randomUUID();
  const targetId = randomUUID();
  await prisma.organization.create({
    data: {
      id: orgId,
      companyName: `P3B1 ${orgId.slice(0, 8)}`,
      businessType: BusinessType.RENTAL,
      status: opts?.orgStatus ?? OrganizationStatus.ACTIVE,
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
        email: `target-${targetId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: opts?.userStatus ?? UserStatus.ACTIVE,
      },
    ],
  });
  return { orgId, actorId, targetId };
}

(run ? describe : describe.skip)('USR-P3B.1 central membership (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let membershipOps: MasterSecurityMembershipService;

  beforeAll(() => {
    assertDisposableDb();
    prisma = new PrismaClient();
    const stack = createUsrP3a3IdentityPgStack(prisma);
    const roleService = new OrganizationRoleService(
      prisma as never,
      stack.userAudit,
      new OrganizationRoleVersionService(prisma as never),
    );
    membershipOps = new MasterSecurityMembershipService(
      prisma as never,
      stack.lifecycle,
      stack.inviteService,
      roleService,
      stack.auditDelivery,
      stack.iamAudit,
    );
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const req = {
    user: { id: 'actor', platformRole: 'MASTER_ADMIN', platformPermissions: [] },
    method: 'POST',
    ip: '127.0.0.1',
    headers: { 'user-agent': 'jest' },
  };

  it('M01 — direct assignment creates ACTIVE membership', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const idempotencyKey = `m01-${randomUUID()}`;
    const result = await membershipOps.assignMembership(
      targetId,
      {
        idempotencyKey,
        organizationId: orgId,
        membershipRole: MembershipRole.WORKER,
      },
      actorId,
      req,
    );
    expect(result.idempotentReplay).toBe(false);
    expect(result.status).toBe(MembershipStatus.ACTIVE);
    const row = await prisma.organizationMembership.findFirst({
      where: { userId: targetId, organizationId: orgId },
    });
    expect(row?.status).toBe(MembershipStatus.ACTIVE);
  });

  it('M03/M24 — same idempotency key replay returns stored result', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const idempotencyKey = `m24-${randomUUID()}`;
    const dto = {
      idempotencyKey,
      organizationId: orgId,
      membershipRole: MembershipRole.WORKER,
    };
    const first = await membershipOps.assignMembership(targetId, dto, actorId, req);
    const second = await membershipOps.assignMembership(targetId, dto, actorId, req);
    expect(second.idempotentReplay).toBe(true);
    expect(second.membershipId).toBe(first.membershipId);
    expect(second.securityOperationId).toBe(first.securityOperationId);
  });

  it('M14 — membershipId belonging to another user is rejected', async () => {
    const a = await seedOrgUser(prisma);
    const b = await seedOrgUser(prisma);
    const membership = await prisma.organizationMembership.create({
      data: {
        userId: b.targetId,
        organizationId: b.orgId,
        role: MembershipRole.WORKER,
        status: MembershipStatus.ACTIVE,
      },
    });
    await expect(
      membershipOps.suspendMembership(
        a.targetId,
        membership.id,
        { idempotencyKey: `m14-${randomUUID()}` },
        a.actorId,
        req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'MEMBERSHIP_USER_MISMATCH' },
    });
  });

  it('M19 — non-ACTIVE organization assignment denied', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma, {
      orgStatus: OrganizationStatus.SUSPENDED,
    });
    await expect(
      membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: `m19-${randomUUID()}`,
          organizationId: orgId,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'ORGANIZATION_NOT_ACTIVE' },
    });
  });

  it('R03/M03 — assign blocked for SUSPENDED membership (no silent reactivation)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const membership = await prisma.organizationMembership.create({
      data: {
        userId: targetId,
        organizationId: orgId,
        role: MembershipRole.WORKER,
        status: MembershipStatus.SUSPENDED,
      },
    });
    await expect(
      membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: `r03-suspend-${randomUUID()}`,
          organizationId: orgId,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'MEMBERSHIP_ASSIGN_BLOCKED' },
    });
    const after = await prisma.organizationMembership.findUnique({ where: { id: membership.id } });
    expect(after?.status).toBe(MembershipStatus.SUSPENDED);
  });

  it('R02 — invalid idempotency key rejected', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await expect(
      membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: 'short',
          organizationId: orgId,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'OPERATION_IDEMPOTENCY_KEY_INVALID' },
    });
  });

  it('R04/M21 — cannot remove last effective org admin', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await prisma.organizationMembership.create({
      data: {
        userId: targetId,
        organizationId: orgId,
        role: MembershipRole.ORG_ADMIN,
        status: MembershipStatus.ACTIVE,
      },
    });
    const membership = await prisma.organizationMembership.findFirstOrThrow({
      where: { userId: targetId, organizationId: orgId },
    });
    await expect(
      membershipOps.removeMembership(
        targetId,
        membership.id,
        { idempotencyKey: `r04-last-admin-${randomUUID()}` },
        actorId,
        req,
      ),
    ).rejects.toThrow();
    expect(
      await prisma.organizationMembership.findUnique({ where: { id: membership.id } }),
    ).toMatchObject({ status: MembershipStatus.ACTIVE });
  });

  it('M23 — suspended global admin is not counted as effective org admin', async () => {
    const orgId = randomUUID();
    const suspendedAdminId = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'Admin count org',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await prisma.user.create({
      data: {
        id: suspendedAdminId,
        email: `suspended-admin-${suspendedAdminId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.SUSPENDED,
      },
    });
    await prisma.organizationMembership.create({
      data: {
        userId: suspendedAdminId,
        organizationId: orgId,
        role: MembershipRole.ORG_ADMIN,
        status: MembershipStatus.ACTIVE,
      },
    });
    const count = await countEffectiveOrgAdmins(prisma, orgId);
    expect(count).toBe(0);
  });
});