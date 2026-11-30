/**
 * USR-P3B.1 — privileged operation idempotency and replay (PostgreSQL).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, MembershipStatus, PrismaClient } from '@prisma/client';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  trustedInternalMaAuditReq,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';
import type { MasterSecurityMembershipService } from './master-security-membership.service';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 membership idempotency (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let membershipOps: MasterSecurityMembershipService;
  let stack: ReturnType<typeof createUsrP3b1MembershipStack>['stack'];

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    ({ membershipOps, stack } = createUsrP3b1MembershipStack(prisma));
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const req = trustedInternalMaAuditReq;

  it('C05 — same-key same-payload assign replay', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `idem-assign-${randomUUID()}`;
    const dto = { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER };
    const a = await membershipOps.assignMembership(targetId, dto, actorId, req);
    const b = await membershipOps.assignMembership(targetId, dto, actorId, req);
    expect(b.idempotentReplay).toBe(true);
    expect(b.membershipId).toBe(a.membershipId);
    const memberships = await prisma.organizationMembership.count({
      where: { userId: targetId, organizationId: orgId },
    });
    expect(memberships).toBe(1);
  });

  it('C05 — concurrent same-key assign requests', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `idem-conc-${randomUUID()}`;
    const dto = { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER };
    const results = await Promise.allSettled([
      membershipOps.assignMembership(targetId, dto, actorId, req),
      membershipOps.assignMembership(targetId, dto, actorId, req),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled').map(
      (r) => (r as PromiseFulfilledResult<Awaited<ReturnType<MasterSecurityMembershipService['assignMembership']>>>).value,
    );
    expect(fulfilled.length).toBe(2);
    expect(new Set(fulfilled.map((v) => v.membershipId)).size).toBe(1);
    expect(fulfilled.some((v) => v.idempotentReplay)).toBe(true);
  });

  it('C05 — changed payload same key rejected', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `idem-chg-${randomUUID()}`;
    await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER, reason: 'a' },
      actorId,
      req,
    );
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER, reason: 'b' },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'OPERATION_IDEMPOTENCY_CONFLICT' } });
  });

  it('F03 — concurrent cross-target same-key assign (exactly one row each)', async () => {
    const a = await seedOrgUser(prisma);
    const b = await seedOrgUser(prisma);
    const key = `conc-x-${randomUUID()}`;
    const dtoA = { idempotencyKey: key, organizationId: a.orgId, membershipRole: MembershipRole.WORKER };
    const results = await Promise.allSettled([
      membershipOps.assignMembership(a.targetId, dtoA, a.actorId, req),
      membershipOps.assignMembership(
        b.targetId,
        { idempotencyKey: key, organizationId: b.orgId, membershipRole: MembershipRole.WORKER },
        b.actorId,
        req,
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    expect(results.filter((r) => r.status === 'rejected').length).toBe(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ response: { code: 'OPERATION_IDEMPOTENCY_CONFLICT' } });
  });

  it('C05 — cross-target same key rejected', async () => {
    const a = await seedOrgUser(prisma);
    const b = await seedOrgUser(prisma);
    const key = `idem-x-target-${randomUUID()}`;
    await membershipOps.assignMembership(
      a.targetId,
      { idempotencyKey: key, organizationId: a.orgId, membershipRole: MembershipRole.WORKER },
      a.actorId,
      req,
    );
    await expect(
      membershipOps.assignMembership(
        b.targetId,
        { idempotencyKey: key, organizationId: b.orgId, membershipRole: MembershipRole.WORKER },
        b.actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'OPERATION_IDEMPOTENCY_CONFLICT' } });
  });

  it('C05 — cross-action same key rejected', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const membership = await seedActiveMembership(prisma, orgId, targetId);
    const key = `idem-x-act-${randomUUID()}`;
    await membershipOps.suspendMembership(
      targetId,
      membership.id,
      { idempotencyKey: key },
      actorId,
      req,
    );
    await expect(
      membershipOps.reactivateMembership(
        targetId,
        membership.id,
        { idempotencyKey: key },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'OPERATION_IDEMPOTENCY_CONFLICT' } });
  });

  it('C05 — suspend replay after commit', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const membership = await seedActiveMembership(prisma, orgId, targetId);
    const key = `idem-sus-${randomUUID()}`;
    const first = await membershipOps.suspendMembership(
      targetId,
      membership.id,
      { idempotencyKey: key },
      actorId,
      req,
    );
    const replay = await membershipOps.suspendMembership(
      targetId,
      membership.id,
      { idempotencyKey: key },
      actorId,
      req,
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.membershipId).toBe(first.membershipId);
    const row = await prisma.organizationMembership.findUnique({ where: { id: membership.id } });
    expect(row?.status).toBe(MembershipStatus.SUSPENDED);
    const auditRows = await prisma.masterAdminAuditOutbox.count({
      where: { idempotencyKey: `ma-security-membership-audit:op:${first.securityOperationId}` },
    });
    expect(auditRows).toBeGreaterThanOrEqual(1);
  });

  it('M27 — lost acknowledgement after committed assign (post-commit outbox processing)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `m27-${randomUUID()}`;
    const dto = { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER };
    const spy = jest.spyOn(stack.iamAudit, 'processOutboxIds').mockRejectedValueOnce(new Error('M27_lost_ack_boundary'));
    await expect(membershipOps.assignMembership(targetId, dto, actorId, req)).rejects.toThrow('M27_lost_ack_boundary');
    spy.mockRestore();
    expect(
      await prisma.organizationMembership.count({ where: { userId: targetId, organizationId: orgId } }),
    ).toBe(1);
    const replay = await membershipOps.assignMembership(targetId, dto, actorId, req);
    expect(replay.idempotentReplay).toBe(true);
    expect(
      await prisma.organizationMembership.count({ where: { userId: targetId, organizationId: orgId } }),
    ).toBe(1);
  });

  it('M28b — post-commit audit delivery failure with canonical recovery', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const m = await seedActiveMembership(prisma, orgId, targetId);
    const key = `m28b-${randomUUID()}`;
    let deliveryCalls = 0;
    jest.spyOn(stack.auditDelivery, 'attemptImmediateDelivery').mockImplementation(async () => {
      deliveryCalls += 1;
      return 'FAILED';
    });
    const first = await membershipOps.suspendMembership(
      targetId,
      m.id,
      { idempotencyKey: key },
      actorId,
      req,
    );
    expect(deliveryCalls).toBeGreaterThanOrEqual(1);
    const outbox = await prisma.masterAdminAuditOutbox.findFirstOrThrow({
      where: { idempotencyKey: `ma-security-membership-audit:op:${first.securityOperationId}` },
    });
    expect(outbox.status).not.toBe('PROCESSED');
    jest.restoreAllMocks();
    await stack.auditDelivery.attemptImmediateDelivery(outbox.id);
    const afterDelivery = await prisma.masterAdminAuditOutbox.findUniqueOrThrow({ where: { id: outbox.id } });
    expect(afterDelivery.status).toBe('PROCESSED');
    const replay = await membershipOps.suspendMembership(
      targetId,
      m.id,
      { idempotencyKey: key },
      actorId,
      req,
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(
      await prisma.masterAdminAuditOutbox.count({
        where: { idempotencyKey: `ma-security-membership-audit:op:${first.securityOperationId}` },
      }),
    ).toBe(1);
  });

  it('M28 — audit persistence failure rolls back assign mutation', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `m28-${randomUUID()}`;
    jest
      .spyOn(stack.auditDelivery, 'persistAuthoritativeAuditIntent')
      .mockRejectedValueOnce(new Error('M28_audit_persist_fail'));
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toThrow();
    expect(
      await prisma.organizationMembership.count({ where: { userId: targetId, organizationId: orgId } }),
    ).toBe(0);
    jest.restoreAllMocks();
  });
});