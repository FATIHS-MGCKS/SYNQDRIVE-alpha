/**
 * USR-P3B.3 SEAL-B — B08 residual evidence (A–F).
 */
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import {
  IamSessionRevocationStatus,
  MfaFactorType,
  MembershipRole,
  PlatformPermissionKey,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { encryptMfaSecret } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { authenticator } from 'otplib';
import { createUsrP3a3IdentityPgStack } from '@modules/users/testing/usr-p3a3-identity-pg-stack.helper';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3SessionEvidenceStack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  seedOrgUser,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3a3HttpDisposableDb,
  createUsrP3b3GlobalAccountHttpApp,
  globalAccountReactivatePath,
  issueMasterPrivilegedHttpSession,
  seedMasterAdminWithTotp,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
} from './testing/usr-p3b3-global-account-http-nest.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B residuals (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let ctx: ReturnType<typeof createUsrP3b3SessionEvidenceStack>;
  let p3a: ReturnType<typeof createUsrP3a3IdentityPgStack>;
  const req = trustedInternalMaAuditReq;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3a3HttpDisposableDb(USR_P3B3_PG_OPT_IN);
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    prisma = new PrismaClient();
    ctx = createUsrP3b3SessionEvidenceStack(prisma);
    p3a = createUsrP3a3IdentityPgStack(prisma);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  it('B08-A — credential setup denied while globally suspended (P3A parity)', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b08a-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const opId = `op-b08a-${randomUUID()}`;
    await expect(
      p3a.passwordReset.requestAdminResetBoundToOperation({
        organizationId: orgId,
        userId: targetId,
        actorUserId: actorId,
        securityOperationId: opId,
      }),
    ).rejects.toBeTruthy();
  });

  it('B08-B — valid TOTP MFA factors preserved across global block and reactivate', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const secret = authenticator.generateSecret();
    const factor = await prisma.userMfaFactor.create({
      data: {
        userId: targetId,
        factorType: MfaFactorType.TOTP,
        encryptedSecret: encryptMfaSecret(secret),
        label: 'b08b',
        verifiedAt: new Date(),
        enabledAt: new Date(),
      },
    });
    const code = authenticator.generate(secret);
    expect(authenticator.check(code, secret)).toBe(true);

    await ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `b08b-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    await ctx.globalAccountLifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `b08b-rea-${randomUUID()}` },
      actorId,
      req,
    );

    const after = await prisma.userMfaFactor.findUniqueOrThrow({ where: { id: factor.id } });
    expect(after.encryptedSecret).toBe(factor.encryptedSecret);
    expect(after.enabledAt).not.toBeNull();
  });

  it('B08-C — delayed processIntents invalidation does not resurrect stale sessions', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const processSpy = jest.spyOn(ctx.p2.sessionPolicy, 'processIntents').mockResolvedValue([]);
    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b08c-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    const intents = await prisma.iamSessionRevocationIntent.findMany({
      where: { userId: targetId },
      select: { id: true },
    });
    processSpy.mockRestore();
    await ctx.p2.sessionPolicy.processIntents(intents.map((i) => i.id));
    const done = await prisma.iamSessionRevocationIntent.count({
      where: {
        userId: targetId,
        status: { in: [IamSessionRevocationStatus.COMPLETED] },
      },
    });
    expect(done).toBeGreaterThan(0);
  });

  it('B08-D — audit persistence rollback leaves no partial global mutation', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
    const refreshBefore = await prisma.refreshToken.count({ where: { userId: targetId } });
    jest
      .spyOn(ctx.stack.auditDelivery, 'persistAuthoritativeAuditIntent')
      .mockRejectedValueOnce(new Error('B08_audit_rollback'));
    await expect(
      ctx.globalAccountLifecycle.suspendGlobalAccount(
        targetId,
        { idempotencyKey: `b08d-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
        actorId,
        req,
      ),
    ).rejects.toThrow();
    jest.restoreAllMocks();
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
    expect(after).toEqual(before);
    expect(await prisma.refreshToken.count({ where: { userId: targetId } })).toBe(refreshBefore);
  });

  it('B08-E — lost ack after committed global lifecycle retains durable state', async () => {
    const { actorId, targetId } = await seedOrgUser(prisma);
    const key = `b08e-${randomUUID()}`;
    const spy = jest
      .spyOn(ctx.stack.auditDelivery, 'attemptImmediateDelivery')
      .mockResolvedValue('FAILED');
    const first = await ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    spy.mockRestore();
    expect(first.resultingGlobalStatus).toBe(UserStatus.INACTIVE);
    const replay = await ctx.globalAccountLifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: key, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    expect(replay.idempotentReplay).toBe(true);
  });

  it('B08-F — preservation extensions: password hash and grants after global cycle', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const hash = await bcrypt.hash('B08F-Preserve!', 10);
    await prisma.user.update({ where: { id: targetId }, data: { passwordHash: hash } });
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    await prisma.userPlatformPermissionGrant.create({
      data: {
        userId: targetId,
        permissionKey: PlatformPermissionKey.UI_AUDIT_RENTAL,
        grantedByUserId: actorId,
      },
    });

    const snap = {
      hash,
      grantCount: await prisma.userPlatformPermissionGrant.count({ where: { userId: targetId } }),
    };

    await ctx.globalAccountLifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `b08f-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await ctx.globalAccountLifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `b08f-rea-${randomUUID()}` },
      actorId,
      req,
    );

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { passwordHash: true, status: true },
    });
    expect(user.status).toBe(UserStatus.ACTIVE);
    expect(user.passwordHash).toBe(snap.hash);
    expect(await prisma.userPlatformPermissionGrant.count({ where: { userId: targetId } })).toBe(
      snap.grantCount,
    );
  });

  it('B08-G — HTTP protected contract stable after global reactivate (B06 extension)', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    try {
      const session = await issueMasterPrivilegedHttpSession(http, master);
      await request(http.app.getHttpServer())
        .post(`/api/v1/admin/security/users/${targetId}/suspend`)
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({ idempotencyKey: `b08g-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON })
        .expect(200);
      const session2 = await issueMasterPrivilegedHttpSession(http, master);
      await request(http.app.getHttpServer())
        .post(globalAccountReactivatePath(targetId))
        .set('Authorization', `Bearer ${session2.accessToken}`)
        .set('x-step-up-token', session2.stepUpToken)
        .send({ idempotencyKey: `b08g-rea-${randomUUID()}` })
        .expect(200);
      const session3 = await issueMasterPrivilegedHttpSession(http, master);
      const again = await request(http.app.getHttpServer())
        .post(`/api/v1/admin/security/users/${targetId}/suspend`)
        .set('Authorization', `Bearer ${session3.accessToken}`)
        .set('x-step-up-token', session3.stepUpToken)
        .send({ idempotencyKey: `b08g-sus2-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON });
      expect(again.status).toBe(200);
      expect(again.body.resultingGlobalStatus ?? again.body.user?.status).toBeTruthy();
    } finally {
      await http.app.close();
    }
  });
});