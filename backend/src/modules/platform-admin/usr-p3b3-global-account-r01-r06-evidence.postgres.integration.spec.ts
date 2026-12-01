/**
 * USR-P3B.3 — R01/R06 concentrated PostgreSQL evidence.
 */
import { randomUUID } from 'node:crypto';
import {
  IamSessionRevocationStatus,
  OrganizationStatus,
  PlatformPermissionKey,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import * as request from 'supertest';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3SessionEvidenceStack,
  decodeAccessToken,
  globalAccountDeactivatePath,
  globalAccountReactivatePath,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  seedOrgUser,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';
import { hashStepUpToken } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { canonicalPatchPath } from './testing/usr-p3a3-identity-http-pg.harness';
import {
  assertUsrP3a3HttpDisposableDb,
  createUsrP3b3GlobalAccountHttpApp,
  issueMasterPrivilegedHttpSession,
  seedMasterAdminWithTotp,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
} from './testing/usr-p3b3-global-account-http-nest.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 R01/R06 evidence (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let ctx: ReturnType<typeof createUsrP3b3SessionEvidenceStack>;
  let stepUp: IamMfaStepUpService;
  const req = trustedInternalMaAuditReq;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3a3HttpDisposableDb(USR_P3B3_PG_OPT_IN);
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    prisma = new PrismaClient();
    ctx = createUsrP3b3SessionEvidenceStack(prisma);
    stepUp = new IamMfaStepUpService(prisma as never);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  it('GL19 — target-owned unconsumed step-up grant invalidated on global block', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const liveTarget = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { email: true, sessionVersion: true, securityVersion: true },
    });
    const targetPair = await ctx.p2.refresh.issueTokenPair(
      {
        id: targetId,
        email: liveTarget.email!,
        platformRole: UserPlatformRole.USER,
        sessionVersion: liveTarget.sessionVersion,
        securityVersion: liveTarget.securityVersion,
      },
      {
        organizationId: orgId,
        membershipId: mem.id,
        role: 'WORKER',
        membershipVersion: mem.membershipVersion,
      },
    );
    const decoded = decodeAccessToken(targetPair.accessToken);
    const binding = {
      tokenFamily: String(decoded.tokenFamily ?? ''),
      organizationId: orgId,
      membershipId: mem.id,
      sessionVersion: liveTarget.sessionVersion,
      securityVersion: liveTarget.securityVersion,
      membershipVersion: mem.membershipVersion,
    };
    const targetGrant = await stepUp.createGrant({
      userId: targetId,
      actionScope: STEP_UP_ACTION.AUDIT_EXPORT,
      claims: buildMfaClaims({ securityVersion: liveTarget.securityVersion }),
      binding,
    });
    expect(
      await stepUp.validateGrant(targetId, targetGrant.stepUpToken, STEP_UP_ACTION.AUDIT_EXPORT, binding),
    ).toBe(true);

    const grantHash = hashStepUpToken(targetGrant.stepUpToken);
    const preRefresh = await prisma.refreshToken.count({
      where: { userId: targetId, revokedAt: null },
    });

    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `gl19-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await ctx.p2.sessionPolicy.processIntents(
      (
        await prisma.iamSessionRevocationIntent.findMany({
          where: { userId: targetId },
          select: { id: true },
        })
      ).map((row) => row.id),
    );

    const survivingGrant = await prisma.userMfaStepUpGrant.count({
      where: { userId: targetId, tokenHash: grantHash, consumedAt: null },
    });
    expect(survivingGrant).toBe(0);
    expect(
      await stepUp.validateGrant(targetId, targetGrant.stepUpToken, STEP_UP_ACTION.AUDIT_EXPORT, binding),
    ).toBe(false);
    expect(
      await prisma.refreshToken.count({ where: { userId: targetId, revokedAt: null } }),
    ).toBeLessThan(preRefresh);

    await ctx.globalAccountLifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `gl19-rea-${randomUUID()}` },
      actorId,
      req,
    );
    expect(
      await stepUp.validateGrant(targetId, targetGrant.stepUpToken, STEP_UP_ACTION.AUDIT_EXPORT, binding),
    ).toBe(false);
    await expect(
      ctx.p2.refresh.rotate(targetPair.refreshToken, { userAgent: 'jest', ipAddress: '127.0.0.1' }),
    ).rejects.toThrow();
  });

  it('R01-E — delayed session intent processing preserves fresh post-reactivation session', async () => {
    const { orgId, actorId, targetId, actorEmail } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const targetEmail = `tgt-${targetId.slice(0, 8)}@example.test`;
    await prisma.user.update({ where: { id: targetId }, data: { email: targetEmail } });

    const processSpy = jest
      .spyOn(ctx.p2.sessionPolicy, 'processIntents')
      .mockResolvedValue([]);

    const suspendKey = `r01e-sus-${randomUUID()}`;
    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: suspendKey, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );

    const pending = await prisma.iamSessionRevocationIntent.findMany({
      where: { userId: targetId },
      select: { id: true, metadata: true },
    });
    expect(pending.length).toBeGreaterThan(0);

    const versionAfterSuspend = (
      await prisma.user.findUniqueOrThrow({ where: { id: targetId }, select: { sessionVersion: true } })
    ).sessionVersion;

    await ctx.globalAccountLifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `r01e-rea-${randomUUID()}` },
      actorId,
      req,
    );

    const liveUser = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { sessionVersion: true, securityVersion: true, email: true },
    });
    const liveMem = await prisma.organizationMembership.findUniqueOrThrow({
      where: { id: mem.id },
      select: { membershipVersion: true },
    });
    const session = await ctx.p2.refresh.issueTokenPair(
      {
        id: targetId,
        email: liveUser.email ?? targetEmail,
        platformRole: UserPlatformRole.USER,
        sessionVersion: liveUser.sessionVersion,
        securityVersion: liveUser.securityVersion,
      },
      {
        organizationId: orgId,
        membershipId: mem.id,
        role: 'WORKER',
        membershipVersion: liveMem.membershipVersion,
      },
    );
    await ctx.p2.authority.validateAccessJwt(decodeAccessToken(session.accessToken) as never);

    processSpy.mockRestore();
    await ctx.p2.sessionPolicy.processIntents(pending.map((p) => p.id));

    const versionAfterReplay = (
      await prisma.user.findUniqueOrThrow({ where: { id: targetId }, select: { sessionVersion: true } })
    ).sessionVersion;
    expect(versionAfterReplay).toBe(versionAfterSuspend);

    await ctx.p2.authority.validateAccessJwt(decodeAccessToken(session.accessToken) as never);
  });

  it('R01-F — duplicate intent finalization is idempotent', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);

    const key = `r01f-${randomUUID()}`;
    await ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    const intents = await prisma.iamSessionRevocationIntent.findMany({
      where: { userId: targetId },
      select: { id: true },
    });
    const version = (
      await prisma.user.findUniqueOrThrow({ where: { id: targetId }, select: { sessionVersion: true } })
    ).sessionVersion;
    await ctx.p2.sessionPolicy.processIntents(intents.map((i) => i.id));
    await ctx.p2.sessionPolicy.processIntents(intents.map((i) => i.id));
    const versionAfter = (
      await prisma.user.findUniqueOrThrow({ where: { id: targetId }, select: { sessionVersion: true } })
    ).sessionVersion;
    expect(versionAfter).toBe(version);
    const finalized = await prisma.iamSessionRevocationIntent.count({
      where: {
        userId: targetId,
        status: {
          in: [IamSessionRevocationStatus.COMPLETED, IamSessionRevocationStatus.PENDING],
        },
      },
    });
    expect(finalized).toBeGreaterThan(0);
  });

  it('R04 — delegated MASTER_BILLING grant target denied on deactivate', async () => {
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
          email: `bill-${targetId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    await prisma.userPlatformPermissionGrant.create({
      data: {
        userId: targetId,
        permissionKey: PlatformPermissionKey.MASTER_BILLING,
        grantedByUserId: actorId,
      },
    });
    await expect(
      ctx.globalAccountLifecycle.deactivateGlobalAccount(
        targetId,
        { idempotencyKey: `r04-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'PRIVILEGED_TARGET_POLICY_DENY' } });
  });

  it('R06 — governance read distinguishes global eligibility vs org session eligibility', async () => {
    const { targetId, orgId } = await seedOrgUser(prisma, { orgStatus: OrganizationStatus.SUSPENDED });
    await seedActiveMembership(prisma, orgId, targetId);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    try {
      const read = await request(http.app.getHttpServer())
        .get(canonicalPatchPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .expect(200);
      const life = read.body.globalAccountLifecycle;
      expect(life.globalAccountEligible).toBe(true);
      expect(life.hasActiveMembershipRows).toBe(true);
      expect(life.organizationAccessUsable).toBe(false);
    } finally {
      await http.app.close();
    }
  });
});