/**
 * USR-P3B.1 — E02 real access revocation + session resurrection (M08, M10, M12 semantics).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, MembershipStatus, PrismaClient, UserPlatformRole, UserStatus } from '@prisma/client';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1SessionEvidenceStack,
  decodeAccessToken,
  trustedInternalMaAuditReq,
  issueOrgBoundSession,
  seedActiveMembership,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 session access evidence (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let ctx: ReturnType<typeof createUsrP3b1SessionEvidenceStack>;

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    ctx = createUsrP3b1SessionEvidenceStack(prisma);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const req = trustedInternalMaAuditReq;

  async function seedTargetDualOrg() {
    const targetId = randomUUID();
    const actorId = randomUUID();
    const orgA = randomUUID();
    const orgB = randomUUID();
    const email = `target-${targetId.slice(0, 8)}@example.test`;
    await prisma.organization.createMany({
      data: [
        { id: orgA, companyName: 'Org A', businessType: 'RENTAL', status: 'ACTIVE' },
        { id: orgB, companyName: 'Org B', businessType: 'RENTAL', status: 'ACTIVE' },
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

  it('M08 — immediate protected access denial after central suspension', async () => {
    const { targetId, actorId, orgA, orgB, email, memA, memB } = await seedTargetDualOrg();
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

    await ctx.membershipOps.suspendMembership(
      targetId,
      memA.id,
      { idempotencyKey: `m08-${randomUUID()}` },
      actorId,
      req,
    );

    await expect(
      ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionA.accessToken) as never),
    ).rejects.toThrow();
    await expect(ctx.p2.refresh.rotate(sessionA.refreshToken)).rejects.toThrow(/no longer valid/i);
    await ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionB.accessToken) as never);
  });

  it('M12 — immediate protected access denial after central removal', async () => {
    const { targetId, actorId, orgA, orgB, email, memA, memB } = await seedTargetDualOrg();
    await seedActiveMembership(prisma, orgA, actorId, MembershipRole.ORG_ADMIN);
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

    await ctx.membershipOps.removeMembership(
      targetId,
      memA.id,
      { idempotencyKey: `m12-${randomUUID()}` },
      actorId,
      req,
    );

    await expect(
      ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionA.accessToken) as never),
    ).rejects.toThrow();
    await expect(ctx.p2.refresh.rotate(sessionA.refreshToken)).rejects.toThrow(/no longer valid/i);
    await ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionB.accessToken) as never);
  });

  it('M10 — reactivation does not resurrect revoked session family', async () => {
    const { targetId, actorId, orgA, email, memA } = await seedTargetDualOrg();
    const sessionA = await issueOrgBoundSession(ctx.p2.refresh, {
      userId: targetId,
      email,
      organizationId: orgA,
      membershipId: memA.id,
      membershipVersion: memA.membershipVersion,
    });
    const familyBefore = String(decodeAccessToken(sessionA.accessToken).tokenFamily);

    await ctx.membershipOps.suspendMembership(
      targetId,
      memA.id,
      { idempotencyKey: `m10-suspend-${randomUUID()}` },
      actorId,
      req,
    );
    await expect(ctx.p2.refresh.rotate(sessionA.refreshToken)).rejects.toThrow(/no longer valid/i);

    const afterSuspend = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memA.id } });
    await ctx.membershipOps.reactivateMembership(
      targetId,
      memA.id,
      { idempotencyKey: `m10-reactivate-${randomUUID()}` },
      actorId,
      req,
    );

    await expect(ctx.p2.refresh.rotate(sessionA.refreshToken)).rejects.toThrow(/no longer valid/i);
    await expect(
      ctx.p2.authority.validateAccessJwt(decodeAccessToken(sessionA.accessToken) as never),
    ).rejects.toThrow();

    const afterReactivate = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memA.id } });
    expect(afterReactivate.status).toBe(MembershipStatus.ACTIVE);
    expect(afterReactivate.membershipVersion).toBeGreaterThan(afterSuspend.membershipVersion);

    const freshSession = await issueOrgBoundSession(ctx.p2.refresh, {
      userId: targetId,
      email,
      organizationId: orgA,
      membershipId: afterReactivate.id,
      membershipVersion: afterReactivate.membershipVersion,
    });
    const familyAfter = String(decodeAccessToken(freshSession.accessToken).tokenFamily);
    expect(familyAfter).not.toBe(familyBefore);
    await ctx.p2.authority.validateAccessJwt(decodeAccessToken(freshSession.accessToken) as never);
  });
});