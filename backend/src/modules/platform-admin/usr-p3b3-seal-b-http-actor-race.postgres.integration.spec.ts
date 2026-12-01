/**
 * USR-P3B.3 SEAL-B — B05 HTTP in-flight global lifecycle + actor family revocation.
 */
import { randomUUID } from 'node:crypto';
import * as jwt from 'jsonwebtoken';
import * as request from 'supertest';
import { PrismaClient, UserPlatformRole, UserStatus } from '@prisma/client';
import { acquireOrgSessionWriteLock } from '@modules/auth/refresh-token-session-concurrency';
import { waitUntilOrgAdvisoryLockWaiters } from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
import {
  assertUsrP3b3DisposableDb,
  globalAccountSuspendPath,
  GOVERNED_SUSPEND_REASON,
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

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B HTTP actor race (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3a3HttpDisposableDb(USR_P3B3_PG_OPT_IN);
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  it('B05 — family revocation during in-flight HTTP global suspend fails closed', async () => {
    const { targetId, orgId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const targetBefore = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { status: true },
    });
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    const actorBefore = await prisma.user.findUniqueOrThrow({
      where: { id: master.userId },
      select: { securityVersion: true, sessionVersion: true },
    });
    const otherPair = await http.refresh.issueTokenPair(
      {
        id: master.userId,
        email: master.email,
        platformRole: UserPlatformRole.MASTER_ADMIN,
        sessionVersion: actorBefore.sessionVersion,
        securityVersion: actorBefore.securityVersion,
      },
      null,
    );
    try {
      const idemKey = `b05-http-${randomUUID()}`;
      let httpMayStart: () => void = () => undefined;
      const httpAdmission = new Promise<void>((resolve) => {
        httpMayStart = resolve;
      });
      const holder = prisma.$transaction(
        async (tx) => {
          await acquireOrgSessionWriteLock(tx, orgId);
          httpMayStart();
          await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
          await http.refresh.revokeFamily(session.family);
        },
        { timeout: 120_000, maxWait: 120_000 },
      );
      await httpAdmission;
      const httpPromise = request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({ idempotencyKey: idemKey, reason: GOVERNED_SUSPEND_REASON });

      const [res] = await Promise.all([httpPromise, holder]);
      expect(res.status).not.toBe(200);
      expect([400, 401, 403]).toContain(res.status);

      const actorAfter = await prisma.user.findUniqueOrThrow({
        where: { id: master.userId },
        select: { securityVersion: true, sessionVersion: true },
      });
      expect(actorAfter.securityVersion).toBe(actorBefore.securityVersion);
      expect(actorAfter.sessionVersion).toBe(actorBefore.sessionVersion);

      const targetAfter = await prisma.user.findUniqueOrThrow({
        where: { id: targetId },
        select: { status: true },
      });
      expect(targetAfter.status).toBe(targetBefore.status);

      await http.p2.authority.validateAccessJwt(
        jwt.verify(otherPair.accessToken, USR_P3A3_HTTP_JWT_SECRET) as never,
      );
    } finally {
      await http.app.close();
    }
  });

  it('B05b — idempotent HTTP replay after commit tolerates family revoke mid-admission', async () => {
    const { orgId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);

    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    try {
      const session1 = await issueMasterPrivilegedHttpSession(http, master);
      const idemKey = `b05b-replay-${randomUUID()}`;
      const first = await request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session1.accessToken}`)
        .set('x-step-up-token', session1.stepUpToken)
        .send({ idempotencyKey: idemKey, reason: GOVERNED_SUSPEND_REASON });
      expect(first.status).toBe(200);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status,
      ).toBe(UserStatus.SUSPENDED);

      const session2 = await issueMasterPrivilegedHttpSession(http, master);
      let replayMayStart: () => void = () => undefined;
      const replayAdmission = new Promise<void>((resolve) => {
        replayMayStart = resolve;
      });
      const holder = prisma.$transaction(
        async (tx) => {
          await acquireOrgSessionWriteLock(tx, orgId);
          replayMayStart();
          await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
          await http.refresh.revokeFamily(session2.family);
        },
        { timeout: 120_000, maxWait: 120_000 },
      );
      await replayAdmission;
      const replayPromise = request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session2.accessToken}`)
        .set('x-step-up-token', session2.stepUpToken)
        .send({ idempotencyKey: idemKey, reason: GOVERNED_SUSPEND_REASON });

      const [, replayRes] = await Promise.all([holder, replayPromise]);
      expect(replayRes.status).not.toBe(200);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status,
      ).toBe(UserStatus.SUSPENDED);

      const session3 = await issueMasterPrivilegedHttpSession(http, master);
      const idempotentOk = await request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session3.accessToken}`)
        .set('x-step-up-token', session3.stepUpToken)
        .send({ idempotencyKey: idemKey, reason: GOVERNED_SUSPEND_REASON });
      expect(idempotentOk.status).toBe(200);
      expect(idempotentOk.body.idempotentReplay ?? idempotentOk.body.result?.idempotentReplay).toBeTruthy();
    } finally {
      await http.app.close();
    }
  });
});