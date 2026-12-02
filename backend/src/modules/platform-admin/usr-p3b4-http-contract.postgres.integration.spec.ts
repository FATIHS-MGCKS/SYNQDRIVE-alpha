/**
 * USR-P3B.4 SEAL-A — R10 HTTP/PostgreSQL contract (membership read + session operation identity).
 */
import { randomUUID } from 'node:crypto';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';
import { buildMasterAdminSessionRevocationAuditIdempotencyKey } from '@modules/activity-log/master-admin-audit-delivery.contract';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { PrismaClient, UserPlatformRole } from '@prisma/client';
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
    where: { userId: target.targetId, revokedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  expect(row.revokedAt).toBeNull();
  return row.id;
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
      expect(res.body.globalAccountLifecycle).toBeDefined();
      expect(Array.isArray(res.body.globalAccountLifecycle?.lifecycleActionsPermitted)).toBe(true);
      expect(res.body.memberships?.[0]).toEqual(
        expect.objectContaining({
          membershipId: expect.any(String),
          organizationId: expect.any(String),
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

  it('R10-D — action-specific step-up: MASTER_USER_MANAGEMENT grant cannot revoke sessions', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const base = await issueMasterPrivilegedHttpSession(http, master);
    const wrongGrant = await http.stepUp.createGrant({
      userId: master.userId,
      actionScope: STEP_UP_ACTION.MASTER_USER_MANAGEMENT,
      claims: buildMfaClaims({ securityVersion: 0 }),
      binding: base.binding,
    });
    const sessionId = await issueTargetSession(http, dual, dual.memA);
    try {
      const res = await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${base.accessToken}`)
        .set('x-step-up-token', wrongGrant.stepUpToken);
      expect(res.status).toBe(403);
      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).toBeNull();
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
    } finally {
      await http.app.close();
    }
  });

  it('R10-F — legacy bodyless revoke-all succeeds', async () => {
    const dual = await seedDualMembershipTarget(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const actor = await issueRevokeStepUpSession(http, master);
    await issueTargetSession(http, dual, dual.memA);
    await issueTargetSession(http, dual, dual.memB);
    try {
      const res = await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .expect(200);
      expect(res.body.revoked).toBe(true);
      const active = await prisma.refreshToken.count({
        where: { userId: dual.targetId, revokedAt: null },
      });
      expect(active).toBe(0);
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
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actor1.accessToken}`)
        .set('x-step-up-token', actor1.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);

      const actor2 = await issueRevokeStepUpSession(http, master);
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actor2.accessToken}`)
        .set('x-step-up-token', actor2.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);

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
    await issueTargetSession(http, dual, dual.memA);
    const opA = `r10i-revoke-all-${randomUUID()}`;
    const actor1 = await issueRevokeStepUpSession(http, master);
    try {
      await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actor1.accessToken}`)
        .set('x-step-up-token', actor1.stepUpToken)
        .send({ securityOperationId: opA })
        .expect(200);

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
    await issueTargetSession(http, dual, dual.memA);
    try {
      await request(http.app.getHttpServer())
        .post(revokeAllPath(dual.targetId))
        .set('Authorization', `Bearer ${actorA.accessToken}`)
        .set('x-step-up-token', actorA.stepUpToken)
        .send({ securityOperationId: opA })
        .expect(200);

      const freshId = await issueTargetSession(http, dual, dual.memA);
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

  it('R10-K — operation identity cannot be reused across different target sessions', async () => {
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
    try {
      await request(http.app.getHttpServer())
        .post(revokeSessionPath(dual.targetId, sessionId))
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .set('x-step-up-token', actor.stepUpToken)
        .send({ securityOperationId: opId })
        .expect(200);
      deliverySpy.mockRestore();
      const row = await prisma.refreshToken.findUniqueOrThrow({ where: { id: sessionId } });
      expect(row.revokedAt).not.toBeNull();
      const outbox = await prisma.masterAdminAuditOutbox.findUnique({ where: { idempotencyKey } });
      expect(outbox).toBeTruthy();
    } finally {
      deliverySpy.mockRestore();
      await http.app.close();
    }
  });
});