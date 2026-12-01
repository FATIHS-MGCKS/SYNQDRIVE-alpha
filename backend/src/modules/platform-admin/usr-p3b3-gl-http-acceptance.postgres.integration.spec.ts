/**
 * USR-P3B.3 — bounded GL HTTP acceptance (GL07–GL12 subset).
 */
import { randomUUID } from 'node:crypto';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';
import { hashStepUpToken } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { MFA_ERROR, STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import {
  MembershipRole,
  PlatformPermissionKey,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import * as request from 'supertest';
import {
  assertUsrP3b3DisposableDb,
  globalAccountDeactivatePath,
  GOVERNED_DEACTIVATE_REASON,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3a3HttpDisposableDb,
  createUsrP3b3GlobalAccountHttpApp,
  issueMasterPrivilegedHttpSession,
  seedMasterAdminWithTotp,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
} from './testing/usr-p3b3-global-account-http-nest.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 GL HTTP acceptance (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3a3HttpDisposableDb(USR_P3B3_PG_OPT_IN);
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    prisma = new PrismaClient();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  it('GL07 — privileged MASTER_ADMIN target denied on HTTP deactivate', async () => {
    const maActor = await seedMasterAdminWithTotp(prisma);
    const maTargetId = randomUUID();
    await prisma.user.create({
      data: {
        id: maTargetId,
        email: `ma-tgt-${maTargetId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.MASTER_ADMIN,
        status: UserStatus.ACTIVE,
      },
    });
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, maActor);
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(maTargetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `gl07-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('PRIVILEGED_TARGET_POLICY_DENY');
    } finally {
      await ctx.app.close();
    }
  });

  it('GL08 — self-target denied on HTTP deactivate', async () => {
    const maActor = await seedMasterAdminWithTotp(prisma);
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, maActor);
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(maActor.userId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `gl08-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('SELF_TARGET_POLICY_DENY');
    } finally {
      await ctx.app.close();
    }
  });

  it('GL09 — wrong-family / stale step-up grants denied on global account HTTP', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    const wrongGrant = await ctx.stepUp.createGrant({
      userId: master.userId,
      actionScope: STEP_UP_ACTION.MASTER_ORGANIZATION,
      claims: buildMfaClaims({ securityVersion: 0 }),
      binding: session.binding,
    });
    const foreignPair = await ctx.refresh.issueTokenPair(
      {
        id: master.userId,
        email: master.email,
        platformRole: UserPlatformRole.MASTER_ADMIN,
        sessionVersion: 0,
        securityVersion: 0,
      },
      null,
    );
    const tokenHash = hashStepUpToken(session.stepUpToken);
    await prisma.userMfaStepUpGrant.updateMany({
      where: { userId: master.userId, tokenHash },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    try {
      const wrongScope = await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', wrongGrant.stepUpToken)
        .send({
          idempotencyKey: `gl09-scope-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        });
      expect(wrongScope.status).toBe(403);
      expect(wrongScope.body.code).toBe(MFA_ERROR.STEP_UP_EXPIRED);

      const expired = await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `gl09-exp-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        });
      expect(expired.status).toBe(403);
      expect(expired.body.code).toBe(MFA_ERROR.STEP_UP_EXPIRED);

      const fresh = await issueMasterPrivilegedHttpSession(ctx, master);
      const wrongFamily = await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(targetId))
        .set('Authorization', `Bearer ${foreignPair.accessToken}`)
        .set('x-step-up-token', fresh.stepUpToken)
        .send({
          idempotencyKey: `gl09-family-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        });
      expect(wrongFamily.status).toBe(403);
      expect(wrongFamily.body.code).toBe(MFA_ERROR.STEP_UP_EXPIRED);
    } finally {
      await ctx.app.close();
    }
  });

  it('GL10 — privileged billing delegate target denied on HTTP deactivate', async () => {
    const maActor = await seedMasterAdminWithTotp(prisma);
    const targetId = randomUUID();
    await prisma.user.create({
      data: {
        id: targetId,
        email: `bill-tgt-${targetId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await prisma.userPlatformPermissionGrant.create({
      data: {
        userId: targetId,
        permissionKey: PlatformPermissionKey.MASTER_BILLING,
        grantedByUserId: maActor.userId,
      },
    });
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, maActor);
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `gl10-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('PRIVILEGED_TARGET_POLICY_DENY');
    } finally {
      await ctx.app.close();
    }
  });

  it('GL12 — bearer denied on org HTTP after target HTTP deactivate', async () => {
    const { orgId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    const liveTarget = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { email: true, sessionVersion: true, securityVersion: true },
    });
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const targetPair = await ctx.refresh.issueTokenPair(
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
    const master = await seedMasterAdminWithTotp(prisma);
    const maSession = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(targetId))
        .set('Authorization', `Bearer ${maSession.accessToken}`)
        .set('x-step-up-token', maSession.stepUpToken)
        .send({
          idempotencyKey: `gl12-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        })
        .expect(200);

      const res = await request(ctx.app.getHttpServer())
        .get(`/api/v1/organizations/${orgId}/users/${targetId}`)
        .set('Authorization', `Bearer ${targetPair.accessToken}`);
      expect([401, 403]).toContain(res.status);
    } finally {
      await ctx.app.close();
    }
  });
});