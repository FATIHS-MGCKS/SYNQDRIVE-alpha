/**
 * USR-P3B.3 — real-guard HTTP for global account lifecycle mutations.
 */
import { randomUUID } from 'node:crypto';
import { PrismaClient, UserStatus } from '@prisma/client';
import * as request from 'supertest';
import {
  assertUsrP3b3DisposableDb,
  globalAccountDeactivatePath,
  globalAccountReactivatePath,
  globalAccountSuspendPath,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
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
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
} from './testing/usr-p3b3-global-account-http-nest.harness';
import { canonicalPatchPath } from './testing/usr-p3a3-identity-http-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 global account HTTP evidence (PostgreSQL)', () => {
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

  it('E05 — authorized HTTP suspend with step-up', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      await request(ctx.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `http-sus-${randomUUID()}`,
          reason: GOVERNED_SUSPEND_REASON,
        })
        .expect(200);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
      expect(row.status).toBe(UserStatus.SUSPENDED);
    } finally {
      await ctx.app.close();
    }
  });

  it('G16 — unauthorized actor denied', async () => {
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    try {
      await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(randomUUID()))
        .send({
          idempotencyKey: `g16-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        })
        .expect(401);
    } finally {
      await ctx.app.close();
    }
  });

  it('G17 — organization admin denied', async () => {
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const orgAdmin = await seedOrgAdminSession(prisma, ctx.refresh);
    try {
      await request(ctx.app.getHttpServer())
        .post(globalAccountSuspendPath(randomUUID()))
        .set('Authorization', `Bearer ${orgAdmin.accessToken}`)
        .send({
          idempotencyKey: `g17-${randomUUID()}`,
          reason: GOVERNED_SUSPEND_REASON,
        })
        .expect(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('G17b — MASTER_BILLING-only actor denied', async () => {
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const billing = await seedBillingOnlySession(prisma, ctx.refresh, ctx.platformPermissions);
    try {
      await request(ctx.app.getHttpServer())
        .post(globalAccountReactivatePath(randomUUID()))
        .set('Authorization', `Bearer ${billing.accessToken}`)
        .send({ idempotencyKey: `g17b-${randomUUID()}` })
        .expect(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('R06 — read HTTP reflects global status after suspend', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      await request(ctx.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({
          idempotencyKey: `r06-sus-${randomUUID()}`,
          reason: GOVERNED_SUSPEND_REASON,
        })
        .expect(200);
      const read = await request(ctx.app.getHttpServer())
        .get(canonicalPatchPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .expect(200);
      expect(read.body?.globalAccountStatus ?? read.body?.user?.status).toBe(UserStatus.SUSPENDED);
    } finally {
      await ctx.app.close();
    }
  });

  it('GL18 — missing step-up denied on deactivate', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const ctx = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      await request(ctx.app.getHttpServer())
        .post(globalAccountDeactivatePath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .send({
          idempotencyKey: `g18-${randomUUID()}`,
          reason: GOVERNED_DEACTIVATE_REASON,
        })
        .expect(403);
    } finally {
      await ctx.app.close();
    }
  });
});