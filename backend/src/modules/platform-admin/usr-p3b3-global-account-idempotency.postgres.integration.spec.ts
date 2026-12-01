/**
 * USR-P3B.3 — global account idempotency and replay (PostgreSQL).
 */
import { randomUUID } from 'node:crypto';
import { PrismaClient, UserStatus } from '@prisma/client';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedOrgUser,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import type { MasterSecurityGlobalAccountLifecycleService } from './master-security-global-account-lifecycle.service';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 global account idempotency (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let lifecycle: MasterSecurityGlobalAccountLifecycleService;
  let stack: ReturnType<typeof createUsrP3b3Stack>;
  const req = { method: 'POST' as const, ip: '127.0.0.1', headers: { 'user-agent': 'jest' }, trustedInternalExecution: true as const };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    stack = createUsrP3b3Stack(prisma);
    lifecycle = stack.globalAccountLifecycle;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('C05 — same-key suspend replay', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `idem-sus-${randomUUID()}`;
    const dto = { idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON };
    const a = await lifecycle.suspendGlobalAccount(targetId, dto, actorId, req);
    const b = await lifecycle.suspendGlobalAccount(targetId, dto, actorId, req);
    expect(b.idempotentReplay).toBe(true);
    expect(b.resultingGlobalStatus).toBe(a.resultingGlobalStatus);
    expect(await prisma.user.count({ where: { id: targetId, status: UserStatus.SUSPENDED } })).toBe(1);
  });

  it('C05b — concurrent same-key deactivate', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `idem-conc-${randomUUID()}`;
    const dto = { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON };
    const results = await Promise.allSettled([
      lifecycle.deactivateGlobalAccount(targetId, dto, actorId, req),
      lifecycle.deactivateGlobalAccount(targetId, dto, actorId, req),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled').map(
      (r) => (r as PromiseFulfilledResult<Awaited<ReturnType<MasterSecurityGlobalAccountLifecycleService['deactivateGlobalAccount']>>>).value,
    );
    expect(fulfilled.length).toBe(2);
    expect(fulfilled.some((v) => v.idempotentReplay)).toBe(true);
    expect(new Set(fulfilled.map((v) => v.securityOperationId)).size).toBe(1);
  });

  it('C05c — changed reason same key rejected', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `idem-chg-${randomUUID()}`;
    await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await expect(
      lifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: key, reason: `${GOVERNED_SUSPEND_REASON} variant` },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'OPERATION_IDEMPOTENCY_CONFLICT' } });
  });

  it('C05d — reactivate replay after prior mutation', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma, { userStatus: UserStatus.SUSPENDED });
    const key = `idem-rea-${randomUUID()}`;
    const dto = { idempotencyKey: key };
    const first = await lifecycle.reactivateGlobalAccount(targetId, dto, actorId, req);
    const second = await lifecycle.reactivateGlobalAccount(targetId, dto, actorId, req);
    expect(second.idempotentReplay).toBe(true);
    expect(second.resultingGlobalStatus).toBe(first.resultingGlobalStatus);
  });

  it('R01 — post-commit audit delivery failure retains durable intent', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `r01-${randomUUID()}`;
    let deliveryCalls = 0;
    jest.spyOn(stack.stack.auditDelivery, 'attemptImmediateDelivery').mockImplementation(async () => {
      deliveryCalls += 1;
      return 'FAILED';
    });
    const first = await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(deliveryCalls).toBeGreaterThanOrEqual(1);
    const outbox = await prisma.masterAdminAuditOutbox.findFirstOrThrow({
      where: { idempotencyKey: `ma-security-global-account-audit:op:${first.securityOperationId}` },
    });
    expect(outbox.status).not.toBe('PROCESSED');
    jest.restoreAllMocks();
    await stack.stack.auditDelivery.attemptImmediateDelivery(outbox.id);
    const afterDelivery = await prisma.masterAdminAuditOutbox.findUniqueOrThrow({ where: { id: outbox.id } });
    expect(afterDelivery.status).toBe('PROCESSED');
    const replay = await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(replay.idempotentReplay).toBe(true);
  });

  it('GL27 — immutable replay returns single authoritative operation id', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `gl27-${randomUUID()}`;
    const dto = { idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON };
    const first = await lifecycle.suspendGlobalAccount(targetId, dto, actorId, req);
    const second = await lifecycle.suspendGlobalAccount(targetId, dto, actorId, req);
    const third = await lifecycle.suspendGlobalAccount(targetId, dto, actorId, req);
    expect(second.idempotentReplay).toBe(true);
    expect(third.idempotentReplay).toBe(true);
    expect(second.securityOperationId).toBe(first.securityOperationId);
    expect(
      await prisma.user.count({ where: { id: targetId, status: UserStatus.SUSPENDED } }),
    ).toBe(1);
  });

  it('GL28 — lost ack after commit retains durable state and idempotent replay', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `gl28-${randomUUID()}`;
    jest.spyOn(stack.stack.auditDelivery, 'attemptImmediateDelivery').mockResolvedValue('FAILED');
    const committed = await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(committed.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status,
    ).toBe(UserStatus.INACTIVE);
    const replay = await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.securityOperationId).toBe(committed.securityOperationId);
    jest.restoreAllMocks();
  });

  it('R05 — replay admission after audit persistence rollback', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `r05-${randomUUID()}`;
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
    const refreshBefore = await prisma.refreshToken.count({ where: { userId: targetId } });
    const grantsBefore = await prisma.userMfaStepUpGrant.count({ where: { userId: targetId } });
    const intentsBefore = await prisma.iamSessionRevocationIntent.count({ where: { userId: targetId } });
    jest
      .spyOn(stack.stack.auditDelivery, 'persistAuthoritativeAuditIntent')
      .mockRejectedValueOnce(new Error('R05_audit_persist_fail'));
    await expect(
      lifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow();
    const afterRollback = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
    expect(afterRollback).toEqual(before);
    expect(await prisma.refreshToken.count({ where: { userId: targetId } })).toBe(refreshBefore);
    expect(await prisma.userMfaStepUpGrant.count({ where: { userId: targetId } })).toBe(grantsBefore);
    expect(await prisma.iamSessionRevocationIntent.count({ where: { userId: targetId } })).toBe(
      intentsBefore,
    );
    jest.restoreAllMocks();
    const success = await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    expect(success.idempotentReplay).toBe(false);
    expect(success.resultingGlobalStatus).toBe(UserStatus.SUSPENDED);
  });
});