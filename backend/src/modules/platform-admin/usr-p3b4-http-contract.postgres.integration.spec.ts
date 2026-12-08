/**
 * USR-P3B.4 SEAL-A — R10 HTTP/PostgreSQL contract (membership read + session operation identity).
 */
import { randomUUID } from 'node:crypto';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';
import { buildMasterAdminSessionRevocationAuditIdempotencyKey } from '@modules/activity-log/master-admin-audit-delivery.contract';
import { encryptMfaSecret, hashStepUpToken } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { MFA_ERROR, STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import type { StepUpGrantBinding } from '@modules/iam-mfa/iam-mfa-step-up-binding.types';
import * as jwt from 'jsonwebtoken';
import { authenticator } from 'otplib';
import { MasterAdminAuditAction } from '@modules/activity-log/master-admin-audit.contract';
import { MasterAdminAuditOutboxProcessorService } from '@modules/activity-log/master-admin-audit-outbox.processor';
import { MasterAdminAuditOutboxRepository } from '@modules/activity-log/master-admin-audit-outbox.repository';
import {
  MasterAdminAuditOutboxStatus,
  MembershipStatus,
  MfaFactorType,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import * as request from 'supertest';
import {
  assertUsrP3b3DisposableDb,
  issueOrgBoundSession,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3a3HttpDisposableDb,
  createUsrP3b3GlobalAccountHttpApp,
  issueMasterPrivilegedHttpSession,
  seedBillingOnlySession,
  seedMasterAdminWithTotp,
  seedOrgAdminSession,
  type UsrP3b3GlobalAccountHttpContext,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
} from './testing/usr-p3b3-global-account-http-nest.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

function userDetailPath(userId: string): string {
  return `/api/v1/admin/security/users/${userId}`;
}

function revokeSessionPath(userId: string, sessionId: string): string {
  return `/api/v1/admin/security/users/${userId}/sessions/${sessionId}/revoke`;
}

function revokeAllPath(userId: string): string {
  return `/api/v1/admin/security/users/${userId}/sessions/revoke-all`;
}

function mfaResetPath(userId: string): string {
  return `/api/v1/admin/security/users/${userId}/mfa/reset`;
}

type DualTarget = Awaited<ReturnType<typeof seedDualMembershipTarget>>;

async function seedDualMembershipTarget(prisma: PrismaClient) {
  const base = await seedOrgUser(prisma);
  const targetUser = await prisma.user.findUniqueOrThrow({ where: { id: base.targetId } });
  const memA = await seedActiveMembership(prisma, base.orgId, base.targetId);
  expect(memA.userId).toBe(base.targetId);
  expect(memA.organizationId).toBe(base.orgId);
  expect(memA.status).toBe('ACTIVE');

  const orgB = randomUUID();
  await prisma.organization.create({
    data: { id: orgB, companyName: 'P3B4 Org B', businessType: 'RENTAL', status: 'ACTIVE' },
  });
  const memB = await seedActiveMembership(prisma, orgB, base.targetId);
  expect(memB.userId).toBe(base.targetId);
  expect(memB.organizationId).toBe(orgB);
  expect(memA.id).not.toBe(memB.id);

  return {
    ...base,
    targetEmail: targetUser.email!,
    memA,
    memB,
    orgB,
  };
}

async function issueTargetSession(
  ctx: UsrP3b3GlobalAccountHttpContext,
  target: DualTarget,
  membership: DualTarget['memA'],
) {
  await issueOrgBoundSession(ctx.p2.refresh, {
    userId: target.targetId,
    email: target.targetEmail,
    organizationId: membership.organizationId,
    membershipId: membership.id,
    membershipVersion: membership.membershipVersion,
  });
  const row = await ctx.prisma.refreshToken.findFirstOrThrow({
    where: {
      userId: target.targetId,
      organizationId: membership.organizationId,
      revokedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });
  expect(row.revokedAt).toBeNull();
  return row.id;
}

type OutboxEnvelope = {
  auditAction?: string;
  actorUserId?: string;
  metadata?: Record<string, unknown>;
};

function readOutboxEnvelope(outbox: { payload: unknown }): OutboxEnvelope | undefined {
  return (outbox.payload as { masterAdminAuditEnvelope?: OutboxEnvelope }).masterAdminAuditEnvelope;
}

async function expectSessionRevokeOutbox(
  prisma: PrismaClient,
  opId: string,
  expected: {
    targetUserId: string;
    actorUserId: string;
    sessionId?: string;
    operation: 'REVOKE_ONE' | 'REVOKE_ALL';
  },
) {
  const idempotencyKey = buildMasterAdminSessionRevocationAuditIdempotencyKey(opId);
  const outbox = await prisma.masterAdminAuditOutbox.findUnique({ where: { idempotencyKey } });
  expect(outbox).toBeTruthy();
  const env = readOutboxEnvelope(outbox!);
  expect(env?.actorUserId).toBe(expected.actorUserId);
  expect(env?.metadata?.targetUserId).toBe(expected.targetUserId);
  expect(env?.metadata?.operation).toBe(expected.operation);
  expect(env?.metadata?.outcome).toBe('SUCCESS');
  expect(env?.metadata?.securityOperationId).toBe(opId);
  if (expected.sessionId) {
    expect(env?.metadata?.sessionId).toBe(expected.sessionId);
    expect(env?.auditAction).toBe(MasterAdminAuditAction.MASTER_USER_SESSION_REVOKED);
  } else {
    expect(env?.auditAction).toBe(MasterAdminAuditAction.MASTER_USER_SESSIONS_REVOKED_ALL);
  }
  return outbox!;
}

async function assertNoOutboxForOperation(prisma: PrismaClient, opId: string): Promise<void> {
  const idempotencyKey = buildMasterAdminSessionRevocationAuditIdempotencyKey(opId);
  expect(await prisma.masterAdminAuditOutbox.findUnique({ where: { idempotencyKey } })).toBeNull();
}

async function issueRevokeStepUpSession(
  ctx: UsrP3b3GlobalAccountHttpContext,
  master: { userId: string; email: string; secret: string },
  actionScope: typeof STEP_UP_ACTION.REVOKE_OTHER_USER_SESSIONS | 'GLOBAL' = 'GLOBAL',
) {
  const base = await issueMasterPrivilegedHttpSession(ctx, master);
  if (actionScope === 'GLOBAL') {
    return base;
  }
  const grant = await ctx.stepUp.createGrant({
    userId: master.userId,
    actionScope,
    claims: buildMfaClaims({ securityVersion: 0 }),
    binding: base.binding,
  });
  return { ...base, stepUpToken: grant.stepUpToken };
}

async function issueMfaResetStepUpSession(
  ctx: UsrP3b3GlobalAccountHttpContext,
  master: { userId: string; email: string; secret: string },
) {
  const base = await issueMasterPrivilegedHttpSession(ctx, master);
  const grant = await ctx.stepUp.createGrant({
    userId: master.userId,
    actionScope: STEP_UP_ACTION.MFA_RESET_OTHER_USER,
    claims: buildMfaClaims({ securityVersion: base.binding.securityVersion }),
    binding: base.binding,
  });
  return { ...base, stepUpToken: grant.stepUpToken };
}

function buildPlatformGrantContext(binding: StepUpGrantBinding, family: string) {
  return {
    tokenFamily: family,
    organizationId: binding.organizationId,
    membershipId: binding.membershipId,
    sessionVersion: binding.sessionVersion,
    securityVersion: binding.securityVersion,
    membershipVersion: binding.membershipVersion,
  };
}

async function issueStaleMasterPlatformSession(
  ctx: UsrP3b3GlobalAccountHttpContext,
  master: { userId: string; email: string },
) {
  const live = await ctx.prisma.user.findUniqueOrThrow({
    where: { id: master.userId },
    select: { sessionVersion: true, securityVersion: true },
  });
  const pair = await ctx.refresh.issueTokenPair(
    {
      id: master.userId,
      email: master.email,
      platformRole: UserPlatformRole.MASTER_ADMIN,
      sessionVersion: live.sessionVersion,
      securityVersion: live.securityVersion,
    },
    null,
  );
  const decoded = jwt.verify(pair.accessToken, USR_P3A3_HTTP_JWT_SECRET) as jwt.JwtPayload;
  const family = String(decoded.tokenFamily);
  const binding: StepUpGrantBinding = {
    tokenFamily: family,
    organizationId: null,
    membershipId: null,
    sessionVersion: live.sessionVersion,
    securityVersion: live.securityVersion,
    membershipVersion: null,
  };
  return { accessToken: pair.accessToken, binding, family };
}

async function findGrantByToken(prisma: PrismaClient, userId: string, rawToken: string) {
  const tokenHash = hashStepUpToken(rawToken);
  return prisma.userMfaStepUpGrant.findFirst({ where: { userId, tokenHash } });
}

(run ? describe : describe.skip)('USR-P3B.4 SEAL-A HTTP contract (PostgreSQL)', () => {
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

  it('R10-A — HTTP user detail returns persisted membershipId', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    try {
      const res = await request(http.app.getHttpServer())
        .get(userDetailPath(dual.targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .expect(200);
      const row = (res.body.memberships ?? []).find(
        (m: { membershipId: string }) => m.membershipId === dual.memA.id,
      );
      expect(row?.membershipId).toBe(dual.memA.id);
      expect(row?.organizationId).toBe(dual.memA.organizationId);
    } finally {
      await http.app.close();
    }
  });

  it('R10-B — multi-organization memberships expose distinct membership IDs', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    try {
      const res = await request(http.app.getHttpServer())
        .get(userDetailPath(dual.targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .expect(200);
      type MemRow = { organizationId: string; membershipId: string; userId?: string };
      const byOrg = new Map<string, MemRow>(
        (res.body.memberships ?? []).map((m: MemRow) => [m.organizationId, m]),
      );
      const rowA = byOrg.get(dual.memA.organizationId);
      const rowB = byOrg.get(dual.memB.organizationId);
      expect(rowA?.membershipId).toBe(dual.memA.id);
      expect(rowB?.membershipId).toBe(dual.memB.id);
      expect(rowA?.userId ?? dual.targetId).toBe(dual.targetId);
    } finally {
      await http.app.close();
    }
  });

  it('R10-C — additive membership fields preserve global account lifecycle contract', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    try {
      const res = await request(http.app.getHttpServer())
        .get(userDetailPath(dual.targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .expect(200);
      expect(res.body.id).toBe(dual.targetId);
      expect(res.body.globalAccountStatus).toBe(UserStatus.ACTIVE);
      expect(res.body.globalAccountLifecycle).toBeDefined();
      expect(res.body.globalAccountLifecycle.globalAccountStatus).toBe(UserStatus.ACTIVE);
      expect(res.body.globalAccountLifecycle.globalAccountEligible).toBe(true);
      expect(res.body.globalAccountLifecycle.hasActiveMembershipRows).toBe(true);
      expect(res.body.globalAccountLifecycle.organizationAccessUsable).toBe(true);
      expect(Array.isArray(res.body.globalAccountLifecycle.lifecycleActionsPermitted)).toBe(true);
      const memA = (res.body.memberships ?? []).find(
        (m: { membershipId: string }) => m.membershipId === dual.memA.id,
      );
      expect(memA).toEqual(
        expect.objectContaining({
          membershipId: dual.memA.id,
          organizationId: dual.memA.organizationId,
          status: MembershipStatus.ACTIVE,
          role: dual.memA.role,
        }),
      );
    } finally {
      await http.app.close();
    }
  });

  it('R10-D — unauthenticated requests are rejected', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    try {
      await request(http.app.getHttpServer()).get(userDetailPath(dual.targetId)).expect(401);
    } finally {
      await http.app.close();
    }
  });

  it('R10-D — authenticated non-master principals are denied', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const orgAdmin = await seedOrgAdminSession(prisma, http.refresh);
    const billing = await seedBillingOnlySession(prisma, http.refresh, http.platformPermissions);
  const ordinary = await http.refresh.issueTokenPair(
      {
        id: dual.targetId,
        email: dual.targetEmail,
        platformRole: UserPlatformRole.USER,
        sessionVersion: 0,
        securityVersion: 0,
      },
      null,
    );
    try {
      for (const token of [orgAdmin.accessToken, billing.accessToken, ordinary.accessToken]) {
        const res = await request(http.app.getHttpServer())
          .get(userDetailPath(dual.targetId))
          .set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(403);
        expect(res.body.memberships).toBeUndefined();
      }
    } finally {
      await http.app.close();
    }
  });

  it('R10-D — scoped grant validates for REVOKE_OTHER_USER_SESSIONS and is single-use', async () => {
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const stale = await issueStaleMasterPlatformSession(http, master);
    const validationGrant = await http.stepUp.createGrant({
      userId: master.userId,
      actionScope: STEP_UP_ACTION.REVOKE_OTHER_USER_SESSIONS,
      claims: buildMfaClaims({ securityVersion: stale.binding.securityVersion }),
      binding: stale.binding,
    });
  const validationCtx = buildPlatformGrantContext(stale.binding, stale.family);
    try {
      expect(
        await http.stepUp.validateGrant(
          master.userId,
          validationGrant.stepUpToken,
          STEP_UP_ACTION.REVOKE_OTHER_USER_SESSIONS,
          validationCtx,
        ),
      ).toBe(true);
      const consumedRow = await findGrantByToken(prisma, master.userId, validationGrant.stepUpToken);
      expect(consumedRow?.consumedAt).not.toBeNull();
      expect(consumedRow?.actionScope).toBe(STEP_UP_ACTION.REVOKE_OTHER_USER_SESSIONS);
      expect(consumedRow?.tokenFamily).toBe(stale.family);
      expect(
        await http.stepUp.validateGrant(
          master.userId,
          validationGrant.stepUpToken,
          STEP_UP_ACTION.REVOKE_OTHER_USER_SESSIONS,
          validationCtx,
        ),
      ).toBe(false);
    } finally {
      await http.app.close();
    }
  });

  it('R10-D — unconsumed scoped-only grant denied on HTTP dual-guard with stale assurance', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    const stale = await issueStaleMasterPlatformSession(http, master);
    const httpScopedGrant = await http.stepUp.createGrant({
      userId: master.userId,
      actionScope: STEP_UP_ACTION.REVOKE_OTHER_USER_SESSIONS,
      claims: buildMfaClaims({ securityVersion: stale.binding.securityVersion }),
      binding: stale.binding,
    });
    try {
      const res = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${stale.accessToken}`)
        .set('x-step-up-token', httpScopedGrant.stepUpToken);
      expect(res.status).toBe(403);
      expect([MFA_ERROR.STEP_UP_EXPIRED, MFA_ERROR.STEP_UP_REQUIRED]).toContain(res.body.code);
      expect(res.body.action).toBeDefined();
      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).toBeNull();
      const outboxCount = await prisma.masterAdminAuditOutbox.count({
        where: { subjectUserId: dual.targetId },
      });
      expect(outboxCount).toBe(0);
    } finally {
      await http.app.close();
    }
  });

  it('R10-D — MASTER_USER_MANAGEMENT grant cannot satisfy session revoke under stale assurance', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    const stale = await issueStaleMasterPlatformSession(http, master);
    const wrongGrant = await http.stepUp.createGrant({
      userId: master.userId,
      actionScope: STEP_UP_ACTION.MASTER_USER_MANAGEMENT,
      claims: buildMfaClaims({ securityVersion: stale.binding.securityVersion }),
      binding: stale.binding,
    });
    try {
      const res = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${stale.accessToken}`)
        .set('x-step-up-token', wrongGrant.stepUpToken);
      expect(res.status).toBe(403);
      expect([MFA_ERROR.STEP_UP_EXPIRED, MFA_ERROR.STEP_UP_REQUIRED]).toContain(res.body.code);
      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).toBeNull();
    } finally {
      await http.app.close();
    }
  });

  it('R10-D — challenge-issued GLOBAL grant admits single revoke and revoke-all', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const challenged = await issueMasterPrivilegedHttpSession(http, master);
    const grantRow = await findGrantByToken(prisma, master.userId, challenged.stepUpToken);
    expect(grantRow?.actionScope).toBe('GLOBAL');
    expect(grantRow?.tokenFamily).toBe(challenged.family);
    expect(grantRow?.sessionVersion).toBe(challenged.binding.sessionVersion);
    expect(grantRow?.consumedAt).toBeNull();
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    try {
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${challenged.accessToken}`)
        .set('x-step-up-token', challenged.stepUpToken)
        .expect(200);
      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).not.toBeNull();
      const consumed = await findGrantByToken(prisma, master.userId, challenged.stepUpToken);
      expect(consumed?.consumedAt).not.toBeNull();

      const dualSession = await issueTargetSession(http, dual, dual.memB);
      const challenged2 = await issueMasterPrivilegedHttpSession(http, master);
      expect(
        (await findGrantByToken(prisma, master.userId, challenged2.stepUpToken))?.actionScope,
      ).toBe('GLOBAL');
      await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${challenged2.accessToken}`)
        .set('x-step-up-token', challenged2.stepUpToken)
        .expect(200);
      const dualRow = await prisma.refreshToken.findUniqueOrThrow({ where: { id: dualSession } });
      expect(dualRow.revokedAt).not.toBeNull();

      const replay = await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${challenged2.accessToken}`)
        .set('x-step-up-token', challenged2.stepUpToken);
      expect(replay.status).toBe(403);
    } finally {
      await http.app.close();
    }
  });

  it('R10-E — client securityOperationId is persisted in session audit authority', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const actor = await issueRevokeStepUpSession(http, master);
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    const opId = `r10e-client-op-${randomUUID()}`;
    try {
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      const idempotencyKey = buildMasterAdminSessionRevocationAuditIdempotencyKey(opId);
      const outbox = await prisma.masterAdminAuditOutbox.findUnique({ where: { idempotencyKey } });
      expect(outbox).toBeTruthy();
      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).not.toBeNull();
    } finally {
      await http.app.close();
    }
  });

  it('R10-F — legacy bodyless single-session revoke succeeds', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const actor = await issueRevokeStepUpSession(http, master);
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    try {
      const res = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .expect(200);
      expect(res.body.revoked).toBe(true);
      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).not.toBeNull();
      const opProbe = await prisma.masterAdminAuditOutbox.findFirst({
        where: { subjectUserId: dual.targetId },
        orderBy: { createdAt: 'desc' },
      });
      const env = opProbe ? readOutboxEnvelope(opProbe) : undefined;
      expect(env?.metadata?.sessionId).toBe(sessionId);
      expect(env?.metadata?.outcome).toBe('SUCCESS');
      expect(env?.auditAction).toBe(MasterAdminAuditAction.MASTER_USER_SESSION_REVOKED);
    } finally {
      await http.app.close();
    }
  });

  it('R10-F — legacy bodyless revoke-all succeeds', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const actor = await issueRevokeStepUpSession(http, master);
    const idA = await issueTargetSession(http, dual, dual.memA);
    const idB = await issueTargetSession(http, dual, dual.memB);
    const opId = `r10f-revoke-all-${randomUUID()}`;
    try {
      const res = await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      expect(res.body.revoked).toBe(true);
      for (const id of [idA, idB]) {
        const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id } });
        expect(row.revokedAt).not.toBeNull();
      }
      await expectSessionRevokeOutbox(prisma, opId, {
        targetUserId: dual.targetId,
        actorUserId: master.userId,
        operation: 'REVOKE_ALL',
      });
    } finally {
      await http.app.close();
    }
  });

  it('R10-MFA — HTTP MFA reset with MFA_RESET_OTHER_USER step-up clears factors and bumps securityVersion', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: dual.targetId },
      select: { securityVersion: true },
    });
    await prisma.userMfaFactor.create({
      data: {
        userId: dual.targetId,
        factorType: MfaFactorType.TOTP,
        encryptedSecret: encryptMfaSecret(authenticator.generateSecret()),
        label: 'r10-mfa-target',
        verifiedAt: new Date(),
        enabledAt: new Date(),
      },
    });
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    const actor = await issueMfaResetStepUpSession(http, master);
    const idempotencyKey = `r10-mfa-http-${randomUUID()}`;
    try {
      const res = await request(http.app.getHttpServer())
        .post(mfaResetPath(dual.targetId))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .send({ reason: 'p3b4c-http-contract', idempotencyKey })
        .expect(200);
      expect(res.body.reset).toBe(true);
      const factorCount = await prisma.userMfaFactor.count({ where: { userId: dual.targetId } });
      expect(factorCount).toBe(0);
      const after = await prisma.user.findUniqueOrThrow({
        where: { id: dual.targetId },
        select: { securityVersion: true },
      });
      expect(after.securityVersion).toBe(before.securityVersion + 1);
      const session = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(session.revokedAt).not.toBeNull();
      const consumed = await findGrantByToken(prisma, master.userId, actor.stepUpToken);
      expect(consumed?.consumedAt).not.toBeNull();
    } finally {
      await http.app.close();
    }
  });

  it('R10-MFA — REVOKE grant cannot satisfy MFA reset HTTP under stale assurance', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    await prisma.userMfaFactor.create({
      data: {
        userId: dual.targetId,
        factorType: MfaFactorType.TOTP,
        encryptedSecret: encryptMfaSecret(authenticator.generateSecret()),
        label: 'r10-mfa-deny',
        verifiedAt: new Date(),
        enabledAt: new Date(),
      },
    });
    const wrongActor = await issueRevokeStepUpSession(
      http,
      master,
      STEP_UP_ACTION.REVOKE_OTHER_USER_SESSIONS,
    );
    try {
      const res = await request(http.app.getHttpServer())
        .post(mfaResetPath(dual.targetId))
        .set('Authorization', `Bearer ${wrongActor.accessToken}`)
        .set('x-step-up-token', wrongActor.stepUpToken)
        .send({ reason: 'deny-wrong-action', idempotencyKey: `r10-mfa-deny-${randomUUID()}` });
      expect(res.status).toBe(403);
      expect([MFA_ERROR.STEP_UP_EXPIRED, MFA_ERROR.STEP_UP_REQUIRED]).toContain(res.body.code);
      const factorCount = await prisma.userMfaFactor.count({ where: { userId: dual.targetId } });
      expect(factorCount).toBe(1);
    } finally {
      await http.app.close();
    }
  });

  it('R10-G — invalid securityOperationId rejected without session mutation', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    try {
      const actorShort = await issueRevokeStepUpSession(http, master);
      const tooShort = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actorShort.accessToken}`)
        .set('x-step-up-token', actorShort.stepUpToken)
        .send({ securityOperationId: 'short' });
      expect(tooShort.status).toBe(400);

      const actorLong = await issueRevokeStepUpSession(http, master);
      const tooLong = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actorLong.accessToken}`)
        .set('x-step-up-token', actorLong.stepUpToken)
        .send({ securityOperationId: 'x'.repeat(201) });
      expect(tooLong.status).toBe(400);

      const actorNonString = await issueRevokeStepUpSession(http, master);
      const nonString = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actorNonString.accessToken}`)
        .set('x-step-up-token', actorNonString.stepUpToken)
        .send({ securityOperationId: 12345678 });
      expect(nonString.status).toBe(400);
      await assertNoOutboxForOperation(prisma, 'short');
      await assertNoOutboxForOperation(prisma, 'x'.repeat(201));

      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).toBeNull();

      const validOp = `valid-op-${randomUUID()}`;
      const actorValid = await issueRevokeStepUpSession(http, master);
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actorValid.accessToken}`)
        .set('x-step-up-token', actorValid.stepUpToken)
        .send({ securityOperationId: validOp })
        .expect(200);
      expect(
        await prisma.masterAdminAuditOutbox.findUnique({
          where: { idempotencyKey: buildMasterAdminSessionRevocationAuditIdempotencyKey(validOp) },
        }),
      ).toBeTruthy();
    } finally {
      await http.app.close();
    }
  });

  it('R10-H — single-session replay does not duplicate effects or audit intents', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    const siblingId = await issueTargetSession(http, dual, dual.memA);
    const opId = `r10h-replay-${randomUUID()}`;
    const idempotencyKey = buildMasterAdminSessionRevocationAuditIdempotencyKey(opId);
    const actor1 = await issueRevokeStepUpSession(http, master);
    try {
      const first = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actor1.accessToken}`)
        .set('x-step-up-token', actor1.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      expect(first.body.revoked).toBe(true);
      const targetAfterFirst = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(targetAfterFirst.revokedAt).not.toBeNull();

      const actor2 = await issueRevokeStepUpSession(http, master);
      const replay = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actor2.accessToken}`)
        .set('x-step-up-token', actor2.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      expect(replay.body).toEqual(first.body);
      const targetAfterReplay = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(targetAfterReplay.revokedAt?.toISOString()).toBe(targetAfterFirst.revokedAt?.toISOString());

      expect(await prisma.masterAdminAuditOutbox.count({ where: { idempotencyKey } })).toBe(1);
      const sibling = await prisma.refreshToken.findUniqueOrThrow({ where: { id: siblingId } });
      expect(sibling.revokedAt).toBeNull();
    } finally {
      await http.app.close();
    }
  });

  it('R10-I — revoke-all replay does not revoke sessions issued after original operation', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const initialSessionId = await issueTargetSession(http, dual, dual.memA);
    const opA = `r10i-revoke-all-${randomUUID()}`;
    const idempotencyKey = buildMasterAdminSessionRevocationAuditIdempotencyKey(opA);
    const actor1 = await issueRevokeStepUpSession(http, master);
    try {
      await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actor1.accessToken}`)
        .set('x-step-up-token', actor1.stepUpToken)
        .send({ securityOperationId: opA })
        .expect(200);
      const initialRow = await prisma.refreshToken.findUniqueOrThrow({ where: { id: initialSessionId } });
      expect(initialRow.revokedAt).not.toBeNull();

      const freshSessionId = await issueTargetSession(http, dual, dual.memA);

      const actor2 = await issueRevokeStepUpSession(http, master);
      await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actor2.accessToken}`)
        .set('x-step-up-token', actor2.stepUpToken)
        .send({ securityOperationId: opA })
        .expect(200);

      const fresh = await prisma.refreshToken.findUniqueOrThrow({ where: { id: freshSessionId } });
      expect(fresh.revokedAt).toBeNull();
      expect(await prisma.masterAdminAuditOutbox.count({ where: { idempotencyKey } })).toBe(1);
    } finally {
      await http.app.close();
    }
  });

  it('R10-J — independent revoke-all revokes newly issued sessions', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const opA = `r10j-a-${randomUUID()}`;
    const actorA = await issueRevokeStepUpSession(http, master);
    const preRevokeId = await issueTargetSession(http, dual, dual.memA);
    try {
      await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actorA.accessToken}`)
        .set('x-step-up-token', actorA.stepUpToken)
        .send({ securityOperationId: opA })
        .expect(200);
      const preRow = await prisma.refreshToken.findUniqueOrThrow({ where: { id: preRevokeId } });
      expect(preRow.revokedAt).not.toBeNull();

      const freshId = await issueTargetSession(http, dual, dual.memA);
      const freshBeforeB = await prisma.refreshToken.findUniqueOrThrow({ where: { id: freshId } });
      expect(freshBeforeB.revokedAt).toBeNull();
      const opB = `r10j-b-${randomUUID()}`;
      const actorB = await issueRevokeStepUpSession(http, master);
      await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actorB.accessToken}`)
        .set('x-step-up-token', actorB.stepUpToken)
        .send({ securityOperationId: opB })
        .expect(200);

      const fresh = await prisma.refreshToken.findUniqueOrThrow({ where: { id: freshId } });
      expect(fresh.revokedAt).not.toBeNull();
      expect(
        await prisma.masterAdminAuditOutbox.count({
          where: { idempotencyKey: buildMasterAdminSessionRevocationAuditIdempotencyKey(opB) },
        }),
      ).toBe(1);
    } finally {
      await http.app.close();
    }
  });

  it('R10-K01 — operation identity cannot be reused across different target sessions', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const sessionA = await issueTargetSession(http, dual, dual.memA);
    const sessionB = await issueTargetSession(http, dual, dual.memA);
    const opId = `r10k-scope-${randomUUID()}`;
    const actor = await issueRevokeStepUpSession(http, master);
    try {
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionA))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);

      const actor2 = await issueRevokeStepUpSession(http, master);
      const cross = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionB))
        .set('Authorization', `Bearer ${actor2.accessToken}`)
        .set('x-step-up-token', actor2.stepUpToken)
        .send({ securityOperationId: opId });
      expect(cross.status).toBe(200);
      expect(cross.body.revoked).toBe(false);
      const rowB = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionB } });
      expect(rowB.revokedAt).toBeNull();
      await expectSessionRevokeOutbox(prisma, opId, {
        targetUserId: dual.targetId,
        actorUserId: master.userId,
        sessionId: sessionA,
        operation: 'REVOKE_ONE',
      });
    } finally {
      await http.app.close();
    }
  });

  it('R10-K02 — operation identity cannot be reused across different target users', async () => {
    const dualA = await seedDualMembershipTarget(prisma);
    const dualB = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const sessionA = await issueTargetSession(http, dualA, dualA.memA);
    const sessionB = await issueTargetSession(http, dualB, dualB.memA);
    const opId = `r10k2-user-${randomUUID()}`;
    const actor = await issueRevokeStepUpSession(http, master);
    try {
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dualA.targetId, sessionA))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      const actor2 = await issueRevokeStepUpSession(http, master);
      const cross = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dualB.targetId, sessionB))
        .set('Authorization', `Bearer ${actor2.accessToken}`)
        .set('x-step-up-token', actor2.stepUpToken)
        .send({ securityOperationId: opId });
      expect(cross.status).toBe(200);
      expect(cross.body.revoked).toBe(false);
      const rowB = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionB } });
      expect(rowB.revokedAt).toBeNull();
    } finally {
      await http.app.close();
    }
  });

  it('R10-K03a — single-revoke operation identity cannot be reused for revoke-all', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const sessionA = await issueTargetSession(http, dual, dual.memA);
    const sessionB = await issueTargetSession(http, dual, dual.memB);
    const opId = `r10k3-action-${randomUUID()}`;
    const actor = await issueRevokeStepUpSession(http, master);
    try {
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionA))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      const actor2 = await issueRevokeStepUpSession(http, master);
      const cross = await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actor2.accessToken}`)
        .set('x-step-up-token', actor2.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      expect(cross.body.revoked).toBe(true);
      const rowB = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionB } });
      expect(rowB.revokedAt).toBeNull();
      expect(
        await prisma.masterAdminAuditOutbox.count({
          where: { idempotencyKey: buildMasterAdminSessionRevocationAuditIdempotencyKey(opId) },
        }),
      ).toBe(1);
    } finally {
      await http.app.close();
    }
  });

  it('R10-K03b — revoke-all operation identity cannot be reused for single-session revoke', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    await issueTargetSession(http, dual, dual.memA);
    const postAllSession = await issueTargetSession(http, dual, dual.memB);
    const opId = `r10k3b-${randomUUID()}`;
    const actor1 = await issueRevokeStepUpSession(http, master);
    try {
      await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actor1.accessToken}`)
        .set('x-step-up-token', actor1.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      const freshAfterAll = await issueTargetSession(http, dual, dual.memB);
      const actor2 = await issueRevokeStepUpSession(http, master);
      const cross = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, freshAfterAll))
        .set('Authorization', `Bearer ${actor2.accessToken}`)
        .set('x-step-up-token', actor2.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      expect(cross.body.revoked).toBe(false);
      const freshRow = await prisma.refreshToken.findUniqueOrThrow({ where: { id: freshAfterAll } });
      expect(freshRow.revokedAt).toBeNull();
      expect(
        await prisma.masterAdminAuditOutbox.count({
          where: { idempotencyKey: buildMasterAdminSessionRevocationAuditIdempotencyKey(opId) },
        }),
      ).toBe(1);
    } finally {
      await http.app.close();
    }
  });

  it('R10-K04 — same target session and operation identity cannot cross admitted actors', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const masterA = await seedMasterAdminWithTotp(prisma);
    const masterB = await seedMasterAdminWithTotp(prisma);
    const targetSessionId = await issueTargetSession(http, dual, dual.memA);
    const opId = `r10k4-actor-${randomUUID()}`;
    const actorA = await issueRevokeStepUpSession(http, masterA);
    try {
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, targetSessionId))
        .set('Authorization', `Bearer ${actorA.accessToken}`)
        .set('x-step-up-token', actorA.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      const rowAfterA = await prisma.refreshToken.findUniqueOrThrow({ where: { id: targetSessionId } });
      expect(rowAfterA.revokedAt).not.toBeNull();
      const actorB = await issueRevokeStepUpSession(http, masterB);
      const cross = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, targetSessionId))
        .set('Authorization', `Bearer ${actorB.accessToken}`)
        .set('x-step-up-token', actorB.stepUpToken)
        .send({ securityOperationId: opId });
      expect(cross.status).toBe(200);
      expect(cross.body.revoked).toBe(false);
      const outbox = await prisma.masterAdminAuditOutbox.findUnique({
        where: { idempotencyKey: buildMasterAdminSessionRevocationAuditIdempotencyKey(opId) },
      });
      expect(readOutboxEnvelope(outbox!)?.actorUserId).toBe(masterA.userId);
    } finally {
      await http.app.close();
    }
  });

  it('R10-L — audit delivery failure still leaves durable intent and completed revocation', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    const opId = `r10l-audit-${randomUUID()}`;
    const idempotencyKey = buildMasterAdminSessionRevocationAuditIdempotencyKey(opId);
    const deliverySpy = jest
      .spyOn(http.p3.auditDelivery, 'attemptImmediateDelivery')
      .mockRejectedValueOnce(new Error('R10L_delivery_fault'));
    const actor = await issueRevokeStepUpSession(http, master);
    const outboxRepo = new MasterAdminAuditOutboxRepository(prisma as never);
    const processor = new MasterAdminAuditOutboxProcessorService(prisma as never, outboxRepo);
    try {
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      expect(deliverySpy).toHaveBeenCalledTimes(1);
      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).not.toBeNull();
      const outbox = await prisma.masterAdminAuditOutbox.findUnique({ where: { idempotencyKey } });
      expect(outbox).toBeTruthy();
      expect(outbox!.status).toBe(MasterAdminAuditOutboxStatus.PENDING);
      expect(await processor.processOutboxId(outbox!.id)).toBe('processed');
      const logs = await prisma.activityLog.count({
        where: {
          metaJson: { path: ['auditDeliveryIdempotencyKey'], equals: outbox?.idempotencyKey },
        },
      });
      expect(logs).toBe(1);
    } finally {
      deliverySpy.mockRestore();
      await http.app.close();
    }
  });
});