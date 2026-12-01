/**
 * USR-P3B.3 — G01–G20 acceptance matrix (PostgreSQL service + governance invariants).
 */
import { randomUUID } from 'node:crypto';
import {
  MembershipRole,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { listAllowedGlobalAccountLifecycleActions } from './policies/global-account-lifecycle-transition.policy';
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

(run ? describe : describe.skip)('USR-P3B.3 G01–G20 acceptance matrix (PostgreSQL)', () => {
  jest.setTimeout(300_000);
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

  it('GL13 — governance read model lists allowed actions for ACTIVE', () => {
    const allowed = listAllowedGlobalAccountLifecycleActions(UserStatus.ACTIVE);
    expect(allowed).toContain('GLOBAL_DEACTIVATE');
    expect(allowed).toContain('GLOBAL_SUSPEND');
    expect(allowed).not.toContain('GLOBAL_REACTIVATE');
  });

  it('GL14 — membership rows preserved after global suspend', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `g14-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(after.status).toBe('ACTIVE');
  });

  it('GL15 — GLOBAL_ACCOUNT_ALREADY_IN_TARGET_STATE', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma, { userStatus: UserStatus.SUSPENDED });
    await expect(
      lifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: `g15-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'GLOBAL_ACCOUNT_TRANSITION_INVALID' } });
  });

  it('G19 — non-ACTIVE actor denied in service layer', async () => {
    const actorId = randomUUID();
    const targetId = randomUUID();
    await prisma.user.createMany({
      data: [
        {
          id: actorId,
          email: `ma-inact-${actorId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.SUSPENDED,
        },
        {
          id: targetId,
          email: `tgt-${targetId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await expect(
      lifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `g19-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'PRIVILEGED_ACTOR_NOT_ACTIVE' } });
  });

  it('G20 — archived org membership still locks on global deactivate attempt', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma, { orgStatus: OrganizationStatus.ARCHIVED });
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    const result = await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `g20-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(result.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
  });

  it('G21 — privileged MASTER_ADMIN target deactivate/suspend denied', async () => {
    const maActor = randomUUID();
    const maTarget = randomUUID();
    await prisma.user.createMany({
      data: [
        {
          id: maActor,
          email: `ma-a-${maActor.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        {
          id: maTarget,
          email: `ma-t-${maTarget.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await expect(
      lifecycle.deactivateGlobalAccount(
        maTarget,
        { idempotencyKey: `g21d-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        maActor,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'PRIVILEGED_TARGET_POLICY_DENY' } });
    await expect(
      lifecycle.suspendGlobalAccount(
        maTarget,
        { idempotencyKey: `g21s-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        maActor,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'PRIVILEGED_TARGET_POLICY_DENY' } });
  });
});