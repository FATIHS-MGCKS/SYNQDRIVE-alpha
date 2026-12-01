/**
 * USR-P3B.3 — central Master Admin global account lifecycle (PostgreSQL).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, PrismaClient, UserPlatformRole, UserStatus } from '@prisma/client';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import { LAST_ORG_ADMIN_MESSAGE } from '@shared/auth/permission.constants';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 global account lifecycle (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let lifecycle: ReturnType<typeof createUsrP3b3Stack>['globalAccountLifecycle'];
  const req = { method: 'POST' as const, ip: '127.0.0.1', headers: { 'user-agent': 'jest' }, trustedInternalExecution: true as const };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    ({ globalAccountLifecycle: lifecycle } = createUsrP3b3Stack(prisma));
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('GL01 — deactivate ACTIVE → INACTIVE', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const result = await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `g01-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(result.idempotentReplay).toBe(false);
    expect(result.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    expect(row.status).toBe(UserStatus.INACTIVE);
    expect(row.securityVersion).toBeGreaterThan(0);
  });

  it('GL02 — suspend ACTIVE → SUSPENDED', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const result = await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `g02-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    expect(result.resultingGlobalStatus).toBe(UserStatus.SUSPENDED);
  });

  it('GL03 — INACTIVE and SUSPENDED remain distinct (no direct cross-transition)', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma, { userStatus: UserStatus.INACTIVE });
    await expect(
      lifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: `gl03-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_TRANSITION_BLOCKED' } });
    const { actorId: actor2, targetId: target2 } = await seedOrgUser(prisma, { userStatus: UserStatus.SUSPENDED });
    await expect(
      lifecycle.deactivateGlobalAccount(
        target2,
        { idempotencyKey: `gl03-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actor2,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_TRANSITION_BLOCKED' } });
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status,
    ).toBe(UserStatus.INACTIVE);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: target2 } })).status,
    ).toBe(UserStatus.SUSPENDED);
  });

  it('GL04 — reactivate INACTIVE → ACTIVE', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma, { userStatus: UserStatus.INACTIVE });
    const result = await lifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `g03-${randomUUID()}` },
      actorId,
      req,
    );
    expect(result.resultingGlobalStatus).toBe(UserStatus.ACTIVE);
  });

  it('GL05 — reactivate SUSPENDED → ACTIVE', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma, { userStatus: UserStatus.SUSPENDED });
    const result = await lifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `g04-${randomUUID()}` },
      actorId,
      req,
    );
    expect(result.resultingGlobalStatus).toBe(UserStatus.ACTIVE);
  });

  it('GL06 — GOVERNED_REASON_REQUIRED on suspend', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    await expect(
      lifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: `g05-${randomUUID()}`, reason: 'short' },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GOVERNED_REASON_REQUIRED' } });
  });

  it('GL08 — PRIVILEGED_TARGET_POLICY_DENY for MASTER_ADMIN deactivate', async () => {
    const actorId = randomUUID();
    const targetId = randomUUID();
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
          email: `ma-target-${targetId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await expect(
      lifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `g07-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'PRIVILEGED_TARGET_POLICY_DENY' } });
  });

  it('GL09 — SELF_TARGET_POLICY_DENY', async () => {
    const { actorId } = await seedOrgUser(prisma);
    await expect(
      lifecycle.deactivateGlobalAccount(
        actorId,
        { idempotencyKey: `g08-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'SELF_TARGET_POLICY_DENY' } });
  });

  it('GL29 — durable MA audit intent persisted on deactivate', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `gl29-${randomUUID()}`;
    await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    const row = await prisma.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: `ma-security-global-account-audit:op:${key}` },
    });
    expect(row).not.toBeNull();
    expect(row?.status).toBeDefined();
  });

  it('R03 — sole remaining ordinary org admin reactivates after global suspension', async () => {
    const { orgId, actorId } = await seedOrgUser(prisma);
    const targetId = randomUUID();
    await prisma.user.create({
      data: {
        id: targetId,
        email: `r03-${targetId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.SUSPENDED,
      },
    });
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.ORG_ADMIN);
    const result = await lifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `r03-${randomUUID()}` },
      actorId,
      req,
    );
    expect(result.resultingGlobalStatus).toBe(UserStatus.ACTIVE);
  });

  it('R04 — privileged reactivate denied for SUSPENDED MASTER_ADMIN', async () => {
    const maActor = randomUUID();
    const maTarget = randomUUID();
    await prisma.user.createMany({
      data: [
        {
          id: maActor,
          email: `r04a-${maActor.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        {
          id: maTarget,
          email: `r04t-${maTarget.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.SUSPENDED,
        },
      ],
    });
    await expect(
      lifecycle.reactivateGlobalAccount(
        maTarget,
        { idempotencyKey: `r04s-${randomUUID()}` },
        maActor,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'PRIVILEGED_TARGET_POLICY_DENY' } });
  });

  it('R04b — privileged reactivate denied for ACTIVE MASTER_ADMIN (invalid transition)', async () => {
    const maActor = randomUUID();
    const maTarget = randomUUID();
    await prisma.user.createMany({
      data: [
        {
          id: maActor,
          email: `r04-a-${maActor.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        {
          id: maTarget,
          email: `r04-t-${maTarget.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await expect(
      lifecycle.reactivateGlobalAccount(
        maTarget,
        { idempotencyKey: `r04-${randomUUID()}` },
        maActor,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'PRIVILEGED_TARGET_POLICY_DENY' } });
  });

  it('G09 — LAST_ORG_ADMIN blocks global deactivate', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.ORG_ADMIN);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(1);
    await expect(
      lifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `g09-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
  });
});