/**
 * USR-P3B.3 — session invalidation after global account block (PostgreSQL).
 */
import { randomUUID } from 'node:crypto';
import {
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3SessionEvidenceStack,
  decodeAccessToken,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  issueOrgBoundSession,
  seedActiveMembership,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 global account session access (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let ctx: ReturnType<typeof createUsrP3b3SessionEvidenceStack>;

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    ctx = createUsrP3b3SessionEvidenceStack(prisma);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const req = trustedInternalMaAuditReq;

  async function seedDualOrgTarget() {
    const targetId = randomUUID();
    const actorId = randomUUID();
    const orgA = randomUUID();
    const orgB = randomUUID();
    const email = `ga-target-${targetId.slice(0, 8)}@example.test`;
    await prisma.organization.createMany({
      data: [
        { id: orgA, companyName: 'GA Org A', businessType: 'RENTAL', status: 'ACTIVE' },
        { id: orgB, companyName: 'GA Org B', businessType: 'RENTAL', status: 'ACTIVE' },
      ],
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
          email,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    const memA = await seedActiveMembership(prisma, orgA, targetId);
    const memB = await seedActiveMembership(prisma, orgB, targetId);
    return { targetId, actorId, orgA, orgB, email, memA, memB };
  }

  it('GL10 — suspend invalidates all org-bound sessions', async () => {
    const { targetId, actorId, orgA, orgB, email, memA, memB } = await seedDualOrgTarget();
    const sessionA = await issueOrgBoundSession(ctx.p2.refresh, {
      userId: targetId,
      email,
      organizationId: orgA,
      membershipId: memA.id,
      membershipVersion: memA.membershipVersion,
    });
    const sessionB = await issueOrgBoundSession(ctx.p2.refresh, {
      userId: targetId,
      email,
      organizationId: orgB,
      membershipId: memB.id,
      membershipVersion: memB.membershipVersion,
    });
    await ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionA.accessToken) as never);
    await ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionB.accessToken) as never);

    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `g10-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );

    await expect(
      ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionA.accessToken) as never),
    ).rejects.toThrow();
    await expect(
      ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionB.accessToken) as never),
    ).rejects.toThrow();
  });

  it('G11 — deactivate invalidates refresh rotation', async () => {
    const { targetId, actorId, orgA, email, memA } = await seedDualOrgTarget();
    const session = await issueOrgBoundSession(ctx.p2.refresh, {
      userId: targetId,
      email,
      organizationId: orgA,
      membershipId: memA.id,
      membershipVersion: memA.membershipVersion,
    });
    await ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `g11-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    await expect(ctx.p2.refresh.rotate(session.refreshToken)).rejects.toThrow(/no longer valid/i);
  });

  it('GL24 — unrelated user sessions preserved when another account is suspended', async () => {
    const victim = await seedDualOrgTarget();
    const bystander = await seedDualOrgTarget();
    const bystanderSession = await issueOrgBoundSession(ctx.p2.refresh, {
      userId: bystander.targetId,
      email: bystander.email,
      organizationId: bystander.orgA,
      membershipId: bystander.memA.id,
      membershipVersion: bystander.memA.membershipVersion,
    });
    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      victim.targetId,
      { idempotencyKey: `gl24-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      victim.actorId,
      req,
    );
    await expect(
      ctx.p2.authority.validateAccessJwt(decodeAccessToken(bystanderSession.accessToken) as never),
    ).resolves.toMatchObject({ id: bystander.targetId });
  });

  it('GL12 — reactivate does not resurrect pre-block sessions', async () => {
    const { targetId, actorId, orgA, email, memA } = await seedDualOrgTarget();
    const session = await issueOrgBoundSession(ctx.p2.refresh, {
      userId: targetId,
      email,
      organizationId: orgA,
      membershipId: memA.id,
      membershipVersion: memA.membershipVersion,
    });
    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `g12a-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await ctx.globalAccountLifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `g12b-${randomUUID()}` },
      actorId,
      req,
    );
    await expect(
      ctx.p2.authority.validateAccessJwt(decodeAccessToken(session.accessToken) as never),
    ).rejects.toThrow();
  });
});