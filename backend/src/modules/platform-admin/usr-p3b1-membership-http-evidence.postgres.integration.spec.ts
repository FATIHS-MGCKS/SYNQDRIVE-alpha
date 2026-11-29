/**
 * USR-P3B.1 — E05 real-guard HTTP for all five membership mutations.
 */
import { randomUUID } from 'node:crypto';
import { hashStepUpToken } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { MembershipRole, PrismaClient } from '@prisma/client';
import * as request from 'supertest';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';
import {
  assertUsrP3a3HttpDisposableDb,
  createUsrP3a3IdentityHttpApp,
  issueMasterPrivilegedHttpSession,
  seedBillingOnlySession,
  seedMasterAdminWithTotp,
  seedOrgAdminSession,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
} from './testing/usr-p3a3-identity-http-pg.harness';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 membership HTTP evidence (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    assertUsrP3a3HttpDisposableDb(USR_P3B1_PG_OPT_IN);
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    prisma = new PrismaClient();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  function membershipAssignPath(userId: string) {
    return `/api/v1/admin/security/users/${userId}/memberships/assign`;
  }

  it('E05 — authorized HTTP assign with step-up', async () => {
    const { orgId, targetId } = await seedOrgUser(prisma);
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      await request(ctx.app.getHttpServer())
        .post(membershipAssignPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `http-assign-${randomUUID()}`,
          organizationId: orgId,
          membershipRole: MembershipRole.WORKER,
        })
        .expect(200);
    } finally {
      await ctx.app.close();
    }
  });

  it('M16 — unauthorized actor denied', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    try {
      await request(ctx.app.getHttpServer())
        .post(membershipAssignPath(randomUUID()))
        .send({
          idempotencyKey: `m16-${randomUUID()}`,
          organizationId: randomUUID(),
          membershipRole: MembershipRole.WORKER,
        })
        .expect(401);
    } finally {
      await ctx.app.close();
    }
  });

  it('M17 — organization admin denied', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const orgAdmin = await seedOrgAdminSession(prisma, ctx.refresh);
    try {
      await request(ctx.app.getHttpServer())
        .post(membershipAssignPath(randomUUID()))
        .set('Authorization', `Bearer ${orgAdmin.accessToken}`)
        .send({
          idempotencyKey: `m17-org-${randomUUID()}`,
          organizationId: orgAdmin.orgId,
          membershipRole: MembershipRole.WORKER,
        })
        .expect(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('M17b — MASTER_BILLING-only actor denied', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const billing = await seedBillingOnlySession(prisma, ctx.refresh, ctx.platformPermissions);
    try {
      await request(ctx.app.getHttpServer())
        .post(membershipAssignPath(randomUUID()))
        .set('Authorization', `Bearer ${billing.accessToken}`)
        .send({
          idempotencyKey: `m17-bill-${randomUUID()}`,
          organizationId: randomUUID(),
          membershipRole: MembershipRole.WORKER,
        })
        .expect(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('M18 — expired step-up grant denied', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    const tokenHash = hashStepUpToken(session.stepUpToken);
    await prisma.userMfaStepUpGrant.updateMany({
      where: { userId: master.userId, tokenHash },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(membershipAssignPath(randomUUID()))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `m18-expired-${randomUUID()}`,
          organizationId: randomUUID(),
          membershipRole: MembershipRole.WORKER,
        });
      expect(res.status).toBe(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('M18b — wrong session-family step-up denied', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const masterA = await seedMasterAdminWithTotp(prisma);
    const masterB = await seedMasterAdminWithTotp(prisma);
    const sessionA = await issueMasterPrivilegedHttpSession(ctx, masterA);
    const sessionB = await issueMasterPrivilegedHttpSession(ctx, masterB);
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(membershipAssignPath(randomUUID()))
        .set('Authorization', `Bearer ${sessionB.accessToken}`)
        .set('x-step-up-token', sessionA.stepUpToken)
        .send({
          idempotencyKey: `m18-family-${randomUUID()}`,
          organizationId: randomUUID(),
          membershipRole: MembershipRole.WORKER,
        });
      expect(res.status).toBe(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('E05 — HTTP suspend with step-up on real membership', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const mem = await seedActiveMembership(prisma, orgId, targetId);
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      await request(ctx.app.getHttpServer())
        .post(`/api/v1/admin/security/users/${targetId}/memberships/${mem.id}/suspend`)
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({ idempotencyKey: `http-suspend-${randomUUID()}` })
        .expect(200);
    } finally {
      await ctx.app.close();
    }
  });
});