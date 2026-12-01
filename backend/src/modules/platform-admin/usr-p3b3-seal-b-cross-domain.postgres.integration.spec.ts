/**
 * USR-P3B.3 SEAL-B — B07 cross-domain idempotency (membership/role vs global).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, PrismaClient } from '@prisma/client';
import {
  acquireSecurityOperationAdmissionLock,
} from '@modules/auth/refresh-token-session-concurrency';
import {
  waitUntilSecurityOperationAdmissionLockWaiters,
} from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  seedOrgUser,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  seedP3b2WorkerContext,
} from './testing/usr-p3b2-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B cross-domain idempotency (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let lifecycle: ReturnType<typeof createUsrP3b3Stack>['globalAccountLifecycle'];
  let membershipOps: ReturnType<typeof createUsrP3b3Stack>['membershipOps'];
  let p3b2: ReturnType<typeof createUsrP3b2Stack>;
  const req = trustedInternalMaAuditReq;

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3b2DisposableDb();
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    const stack = createUsrP3b3Stack(prisma);
    lifecycle = stack.globalAccountLifecycle;
    membershipOps = stack.membershipOps;
    p3b2 = createUsrP3b2Stack(prisma);
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  it('B07 — concurrent global suspend vs membership suspend same key (one winner)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const key = `b07a-${randomUUID()}`;

    let releaseAdmission: () => void = () => undefined;
    const admissionReleased = new Promise<void>((resolve) => {
      releaseAdmission = resolve;
    });
    const holder = prisma.$transaction(
      async (tx) => {
        await acquireSecurityOperationAdmissionLock(tx, key);
        releaseAdmission();
        await waitUntilSecurityOperationAdmissionLockWaiters(prismaB, key, 1, {
          timeoutMs: 90_000,
        });
        await new Promise((r) => setTimeout(r, 75));
      },
      { timeout: 120_000, maxWait: 120_000 },
    );

    await admissionReleased;
    const results = await Promise.allSettled([
      lifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
      membershipOps.suspendMembership(targetId, mem.id, { idempotencyKey: key }, actorId, req),
      holder,
    ]);
    const mutationResults = results.slice(0, 2);
    expect(mutationResults.filter((r) => r.status === 'fulfilled').length).toBe(1);
    const rejected = mutationResults.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(String(rejected?.reason?.response?.code ?? rejected?.reason)).toMatch(
      /OPERATION_CROSS_ACTION_CONFLICT|OPERATION_IDEMPOTENCY/,
    );
  });

  it('B07b — membership assign then global deactivate same key rejected', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const orgAssign = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgAssign,
        companyName: 'B07b assign org',
        businessType: 'RENTAL',
        status: 'ACTIVE',
      },
    });
    const key = `b07b-${randomUUID()}`;
    await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: key, organizationId: orgAssign, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    await expect(
      lifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'OPERATION_CROSS_ACTION_CONFLICT' } });
  });

  it('B07c — global deactivate then membership suspend same key rejected', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const key = `b07c-${randomUUID()}`;
    await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    await expect(
      membershipOps.suspendMembership(targetId, mem.id, { idempotencyKey: key }, actorId, req),
    ).rejects.toMatchObject({ response: { code: 'OPERATION_CROSS_ACTION_CONFLICT' } });
  });

  it('B07d — concurrent global vs role change same key (role-first arm)', async () => {
    const { orgId, actorId, targetId, mem, req: roleReq } = await seedP3b2WorkerContext(
      prisma,
      p3b2.roleService,
      p3b2.roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const key = `b07d-${randomUUID()}`;
    const results = await Promise.allSettled([
      p3b2.roleOps.changeMembershipRole(
        targetId,
        mem.id,
        { idempotencyKey: key, organizationRoleId: adminRole!.id },
        actorId,
        roleReq,
      ),
      lifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(String(rejected?.reason?.response?.code ?? rejected?.reason)).toMatch(
      /OPERATION_CROSS_ACTION_CONFLICT|OPERATION_IDEMPOTENCY/,
    );
  });

  it('B07e — concurrent global vs role change same key (global-first arm)', async () => {
    const { orgId, actorId, targetId, mem, req: roleReq } = await seedP3b2WorkerContext(
      prisma,
      p3b2.roleService,
      p3b2.roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const key = `b07e-${randomUUID()}`;
    const results = await Promise.allSettled([
      lifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
      p3b2.roleOps.changeMembershipRole(
        targetId,
        mem.id,
        { idempotencyKey: key, organizationRoleId: adminRole!.id },
        actorId,
        roleReq,
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(String(rejected?.reason?.response?.code ?? rejected?.reason)).toMatch(
      /OPERATION_CROSS_ACTION_CONFLICT|OPERATION_IDEMPOTENCY/,
    );
  });
});