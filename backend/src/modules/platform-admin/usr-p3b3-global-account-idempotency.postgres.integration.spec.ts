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
  const req = { method: 'POST' as const, ip: '127.0.0.1', headers: { 'user-agent': 'jest' }, trustedInternalExecution: true as const };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    ({ globalAccountLifecycle: lifecycle } = createUsrP3b3Stack(prisma));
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
});