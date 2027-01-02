/**
 * PRS-P7-001 Step 1 (t59u) — createWithAdmin caller transaction participation.
 *
 * ORG_CREATE_IDENTITY_PG=1 \
 * DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive_org_create_identity_p7_001 \
 * npm test -- --runInBand organizations-create-with-admin-tx-participation.postgres
 */
import { ConflictException } from '@nestjs/common';
import { ActivityAction, ActivityEntity, PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { OrganizationRoleService } from '@modules/users/organization-role.service';
import { OrganizationRoleVersionService } from '@modules/users/organization-role-version.service';
import { OrganizationsService } from './organizations.service';
import {
  assertOrgCreateIdentityDisposablePostgresPreflight,
  isOrgCreateIdentityPostgresIntegrationEnabled,
} from './testing/org-create-identity-disposable-postgres-preflight';

const describePg = isOrgCreateIdentityPostgresIntegrationEnabled() ? describe : describe.skip;

async function cleanupOrg(prisma: PrismaClient, orgId: string, userIds: string[] = []) {
  await prisma.organizationRoleVersion.deleteMany({ where: { organizationId: orgId } });
  await prisma.organizationRoleAssignment.deleteMany({ where: { organizationId: orgId } });
  await prisma.organizationRole.deleteMany({ where: { organizationId: orgId } });
  await prisma.organizationMembership.deleteMany({ where: { organizationId: orgId } });
  for (const userId of userIds) {
    await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
  }
  await prisma.organization.delete({ where: { id: orgId } }).catch(() => undefined);
}

describePg('OrganizationsService.createWithAdmin tx participation (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: OrganizationsService;
  const auditRecord = jest.fn().mockResolvedValue(undefined);

  beforeAll(async () => {
    assertOrgCreateIdentityDisposablePostgresPreflight();
    prisma = new PrismaClient();
    await prisma.$connect();
    const roleVersionService = new OrganizationRoleVersionService(prisma as never);
    const roleService = new OrganizationRoleService(
      prisma as never,
      { record: jest.fn() } as never,
      roleVersionService,
    );
    service = new OrganizationsService(
      prisma as never,
      { record: auditRecord } as never,
      roleService,
      { aggregateDerivedFleetStatusCounts: jest.fn() } as never,
      { get: () => null } as never,
    );
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(() => {
    auditRecord.mockClear();
  });

  const orgPayload = (label: string) => ({
    companyName: `TxPart ${label} ${randomUUID().slice(0, 8)}`,
    email: `ops-${randomUUID()}@tx-part.test`,
  });

  const adminPayload = (suffix: string) => ({
    name: `Admin ${suffix}`,
    email: `admin-tx-${suffix}-${randomUUID()}@tx-part.test`,
    password: 'Str0ng!Passw0rd-1',
  });

  it('standalone path still commits and emits success audit immediately', async () => {
    const admin = adminPayload('standalone');
    const result = await service.createWithAdmin(orgPayload('standalone'), admin, {
      actorUserId: 'ma-standalone',
    });

    expect(result.emitSuccessAuditAfterCommit).toBeUndefined();
    expect(auditRecord).toHaveBeenCalledTimes(1);
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 'ma-standalone',
        action: ActivityAction.CREATE,
        entity: ActivityEntity.ORGANIZATION,
        entityId: result.organization.id,
      }),
    );

    await cleanupOrg(prisma, result.organization.id, [result.admin.id]);
  });

  it('caller transaction rollback leaves no org, user, membership, or success audit', async () => {
    const admin = adminPayload('rollback');
    const companyName = orgPayload('rollback').companyName;

    await expect(
      prisma.$transaction(async (tx) => {
        const result = await service.createWithAdmin(
          { companyName, email: admin.email },
          admin,
          { actorUserId: 'ma-rollback' },
          tx,
        );
        expect(result.emitSuccessAuditAfterCommit).toBeDefined();
        throw new Error('simulated outer rollback');
      }),
    ).rejects.toThrow('simulated outer rollback');

    expect(auditRecord).not.toHaveBeenCalled();
    const user = await prisma.user.findUnique({ where: { email: admin.email } });
    const org = await prisma.organization.findFirst({ where: { companyName } });
    expect(user).toBeNull();
    expect(org).toBeNull();
  });

  it('caller transaction commit persists rows; success audit only after deferred hook', async () => {
    const admin = adminPayload('commit');
    const companyName = orgPayload('commit').companyName;
    let orgId = '';
    let userId = '';
    let emitHook: (() => void) | undefined;

    await prisma.$transaction(async (tx) => {
      const result = await service.createWithAdmin(
        { companyName, email: admin.email },
        admin,
        { actorUserId: 'ma-commit' },
        tx,
      );
      orgId = result.organization.id;
      userId = result.admin.id;
      emitHook = result.emitSuccessAuditAfterCommit;
      expect(emitHook).toBeDefined();
    });

    expect(auditRecord).not.toHaveBeenCalled();

    const orgAfter = await prisma.organization.findUnique({ where: { id: orgId } });
    const userAfter = await prisma.user.findUnique({ where: { id: userId } });
    const membership = await prisma.organizationMembership.findFirst({
      where: { organizationId: orgId, userId },
    });
    expect(orgAfter).not.toBeNull();
    expect(userAfter).not.toBeNull();
    expect(membership).not.toBeNull();

    emitHook!();
    expect(auditRecord).toHaveBeenCalledTimes(1);

    await cleanupOrg(prisma, orgId, [userId]);
  });

  it('concurrent caller transactions with same admin email commit at most one org', async () => {
    const sharedEmail = `concurrent-tx-${randomUUID()}@tx-part.test`;
    const admin = { name: 'Concurrent', email: sharedEmail, password: 'Str0ng!Passw0rd-1' };

    const outcomes = await Promise.allSettled([
      prisma.$transaction((tx) =>
        service.createWithAdmin(
          orgPayload('c1'),
          admin,
          { actorUserId: 'ma-c1' },
          tx,
        ),
      ),
      prisma.$transaction((tx) =>
        service.createWithAdmin(
          orgPayload('c2'),
          admin,
          { actorUserId: 'ma-c2' },
          tx,
        ),
      ),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled') as PromiseFulfilledResult<
      Awaited<ReturnType<OrganizationsService['createWithAdmin']>>
    >[];
    const rejected = outcomes.filter((o) => o.status === 'rejected');

    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictException);

    const winner = fulfilled[0].value;
    winner.emitSuccessAuditAfterCommit?.();
    expect(auditRecord).toHaveBeenCalledTimes(1);

    const users = await prisma.user.findMany({ where: { email: sharedEmail } });
    expect(users).toHaveLength(1);

    await cleanupOrg(prisma, winner.organization.id, [winner.admin.id]);
  });
});