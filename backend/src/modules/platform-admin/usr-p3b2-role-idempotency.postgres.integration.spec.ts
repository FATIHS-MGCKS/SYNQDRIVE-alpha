/**
 * USR-P3B.2 — role mutation idempotency, audit rollback/recovery (RP24, RP27–RP29).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, PrismaClient } from '@prisma/client';
import { buildMasterSecurityRoleAuditIdempotencyKey } from './policies/master-security-role-operation.policy';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  seedP3b2WorkerContext,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import { assertUsrP3b1DisposableDb } from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 role idempotency (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleService: ReturnType<typeof createUsrP3b2Stack>['roleService'];
  let roleVersion: ReturnType<typeof createUsrP3b2Stack>['roleVersion'];
  let stack: ReturnType<typeof createUsrP3b2Stack>;

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    stack = createUsrP3b2Stack(prisma);
    roleOps = stack.roleOps;
    roleService = stack.roleService;
    roleVersion = stack.roleVersion;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('RP24 — audit persistence failure rolls back role mutation', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const beforeRole = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    jest
      .spyOn(stack.stack.auditDelivery, 'persistAuthoritativeAuditIntent')
      .mockRejectedValueOnce(new Error('RP24_audit_persist_fail'));
    await expect(
      roleOps.changeMembershipRole(
        targetId,
        mem.id,
        { idempotencyKey: `rp24-${randomUUID()}`, organizationRoleId: adminRole!.id },
        actorId,
        req,
      ),
    ).rejects.toThrow();
    const afterRole = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(afterRole.organizationRoleId).toBe(beforeRole.organizationRoleId);
    expect(afterRole.membershipVersion).toBe(beforeRole.membershipVersion);
    jest.restoreAllMocks();
  });

  it('RP27 — concurrent duplicate role change single outcome', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const dto = { idempotencyKey: `rp27-${randomUUID()}`, organizationRoleId: adminRole!.id };
    const results = await Promise.allSettled([
      roleOps.changeMembershipRole(targetId, mem.id, dto, actorId, req),
      roleOps.changeMembershipRole(targetId, mem.id, dto, actorId, req),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    expect(fulfilled.length).toBe(2);
    const values = fulfilled.map(
      (r) => (r as PromiseFulfilledResult<Awaited<ReturnType<typeof roleOps.changeMembershipRole>>>).value,
    );
    expect(new Set(values.map((v) => v.assignmentId)).size).toBe(1);
    expect(values.some((v) => v.idempotentReplay)).toBe(true);
  });

  it('RP28 — audit delivery failure recovery with canonical replay', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const key = `rp28-${randomUUID()}`;
    const first = await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: key, organizationRoleId: adminRole!.id },
      actorId,
      req,
    );
    const auditKey = buildMasterSecurityRoleAuditIdempotencyKey(first.securityOperationId);
    const outbox = await prisma.masterAdminAuditOutbox.findFirstOrThrow({
      where: { idempotencyKey: auditKey },
    });
    expect(outbox.status).not.toBe('PROCESSED');
    let deliveryCalls = 0;
    jest.spyOn(stack.stack.auditDelivery, 'attemptImmediateDelivery').mockImplementation(async () => {
      deliveryCalls += 1;
      return 'FAILED';
    });
    await stack.stack.auditDelivery.attemptImmediateDelivery(outbox.id);
    expect(deliveryCalls).toBe(1);
    jest.restoreAllMocks();
    await stack.stack.auditDelivery.attemptImmediateDelivery(outbox.id);
    const processed = await prisma.masterAdminAuditOutbox.findUniqueOrThrow({ where: { id: outbox.id } });
    expect(processed.status).toBe('PROCESSED');
    const replay = await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: key, organizationRoleId: adminRole!.id },
      actorId,
      req,
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(
      await prisma.masterAdminAuditOutbox.count({ where: { idempotencyKey: auditKey } }),
    ).toBe(1);
  });

  it('RP29 — durable audit attribution for role mutation', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const result = await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `rp29-${randomUUID()}`, organizationRoleId: adminRole!.id },
      actorId,
      req,
    );
    const auditKey = buildMasterSecurityRoleAuditIdempotencyKey(result.securityOperationId);
    const row = await prisma.masterAdminAuditOutbox.findFirst({ where: { idempotencyKey: auditKey } });
    expect(row?.payload).toBeTruthy();
    expect(row?.actorUserId).toBe(actorId);
    expect(await prisma.masterAdminAuditOutbox.count({ where: { idempotencyKey: auditKey } })).toBe(1);
  });

  it('RP27b — lost acknowledgement after committed role change', async () => {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const dto = { idempotencyKey: `rp27b-${randomUUID()}`, organizationRoleId: adminRole!.id };
    const spy = jest.spyOn(stack.stack.iamAudit, 'processOutboxIds').mockRejectedValueOnce(new Error('RP27_lost_ack'));
    await expect(roleOps.changeMembershipRole(targetId, mem.id, dto, actorId, req)).rejects.toThrow(
      'RP27_lost_ack',
    );
    spy.mockRestore();
    const row = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(row.organizationRoleId).toBe(adminRole!.id);
    const replay = await roleOps.changeMembershipRole(targetId, mem.id, dto, actorId, req);
    expect(replay.idempotentReplay).toBe(true);
  });
});