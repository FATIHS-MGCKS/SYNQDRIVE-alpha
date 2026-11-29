/**
 * USR-P3B.2 — HTTP guards and step-up on central role mutation (RP13–RP14).
 */
import { randomUUID } from 'node:crypto';
import { buildMfaClaims } from '@shared/auth/auth-session-claims.types';
import { hashStepUpToken } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { MembershipRole, PrismaClient } from '@prisma/client';
import * as request from 'supertest';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  roleAccessPath,
  roleChangePath,
  seedP3b2WorkerContext,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import { assertUsrP3b1DisposableDb } from './testing/usr-p3b1-pg.harness';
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

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 role HTTP evidence (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let p3b2: ReturnType<typeof createUsrP3b2Stack>;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    assertUsrP3a3HttpDisposableDb(USR_P3B2_PG_OPT_IN);
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    prisma = new PrismaClient();
    p3b2 = createUsrP3b2Stack(prisma);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  it('RP13 — unauthorized HTTP actor denied on role POST', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    try {
      await request(ctx.app.getHttpServer())
        .post(roleChangePath(randomUUID(), randomUUID()))
        .send({
          idempotencyKey: `rp13-${randomUUID()}`,
          organizationRoleId: randomUUID(),
        })
        .expect(401);
    } finally {
      await ctx.app.close();
    }
  });

  it('RP13b — organization admin denied on role POST', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const orgAdmin = await seedOrgAdminSession(prisma, ctx.refresh);
    try {
      await request(ctx.app.getHttpServer())
        .post(roleChangePath(randomUUID(), randomUUID()))
        .set('Authorization', `Bearer ${orgAdmin.accessToken}`)
        .send({
          idempotencyKey: `rp13-org-${randomUUID()}`,
          organizationRoleId: randomUUID(),
        })
        .expect(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('RP13c — billing-only actor denied on role POST', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const billing = await seedBillingOnlySession(prisma, ctx.refresh, ctx.platformPermissions);
    try {
      await request(ctx.app.getHttpServer())
        .post(roleChangePath(randomUUID(), randomUUID()))
        .set('Authorization', `Bearer ${billing.accessToken}`)
        .send({
          idempotencyKey: `rp13-bill-${randomUUID()}`,
          organizationRoleId: randomUUID(),
        })
        .expect(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('RP14 — authorized HTTP role change with step-up', async () => {
    const { orgId, targetId, mem } = await seedP3b2WorkerContext(prisma, p3b2.roleService, p3b2.roleVersion);
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      await request(ctx.app.getHttpServer())
        .post(roleChangePath(targetId, mem.id))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `rp14-${randomUUID()}`,
          organizationRoleId: adminRole!.id,
        })
        .expect(200);
      await request(ctx.app.getHttpServer())
        .get(roleAccessPath(targetId, mem.id))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .expect(200);
    } finally {
      await ctx.app.close();
    }
  });

  it('RP14b — expired step-up denied on role POST', async () => {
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
        .post(roleChangePath(randomUUID(), randomUUID()))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `rp14-exp-${randomUUID()}`,
          organizationRoleId: randomUUID(),
        });
      expect(res.status).toBe(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('RP14c — wrong step-up action scope denied', async () => {
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    const wrongGrant = await ctx.stepUp.createGrant({
      userId: master.userId,
      actionScope: STEP_UP_ACTION.MASTER_ORGANIZATION,
      claims: buildMfaClaims({ securityVersion: 0 }),
      binding: session.binding,
    });
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(roleChangePath(randomUUID(), randomUUID()))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', wrongGrant.stepUpToken)
        .send({
          idempotencyKey: `rp14-wrong-${randomUUID()}`,
          organizationRoleId: randomUUID(),
        });
      expect(res.status).toBe(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('RP12 HTTP — forbidNonWhitelisted platform escalation field', async () => {
    const { targetId, mem } = await seedP3b2WorkerContext(prisma, p3b2.roleService, p3b2.roleVersion);
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
  const before = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(roleChangePath(targetId, mem.id))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `rp12-http-${randomUUID()}`,
          organizationRoleId: randomUUID(),
          platformRole: 'MASTER_ADMIN',
        });
      expect([400, 403, 422]).toContain(res.status);
      const after = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
      expect(after.platformRole).toBe(before.platformRole);
    } finally {
      await ctx.app.close();
    }
  });
});