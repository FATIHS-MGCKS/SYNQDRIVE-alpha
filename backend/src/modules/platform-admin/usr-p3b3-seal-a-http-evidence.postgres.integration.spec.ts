/**
 * USR-P3B.3 SEAL-A — HTTP replay and stale actor evidence (GL27/GL28 HTTP subset).
 */
import { randomUUID } from 'node:crypto';
import * as request from 'supertest';
import { PrismaClient, UserStatus } from '@prisma/client';
import {
  assertUsrP3b3DisposableDb,
  globalAccountSuspendPath,
  GOVERNED_SUSPEND_REASON,
  seedOrgUser,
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

(run ? describe : describe.skip)('USR-P3B.3 SEAL-A HTTP evidence (PostgreSQL)', () => {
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

  it('GL27-HTTP — revoked actor cannot replay committed operation via public route', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    const key = `gl27h-revoked-${randomUUID()}`;
    try {
      await request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({ idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON })
        .expect(200);

      const tokens = await prisma.refreshToken.findMany({
        where: { userId: master.userId, revokedAt: null },
        orderBy: { createdAt: 'desc' },
      });
      const head = tokens.find((row) => row.family === session.binding.tokenFamily);
      expect(head).toBeTruthy();
      if (head) {
        await http.refresh.revokeSessionById(master.userId, head.id);
      }

      const denied = await request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({ idempotencyKey: key, reason: GOVERNED_SUSPEND_REASON });
      expect(denied.status).toBe(401);
    } finally {
      await http.app.close();
    }
  });

  it('GL28-HTTP — immutable replay returns original committed result after newer lifecycle transition', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const suspendKey = `gl28h-sus-${randomUUID()}`;
    try {
      const firstSession = await issueMasterPrivilegedHttpSession(http, master);
      const first = await request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${firstSession.accessToken}`)
        .set('x-step-up-token', firstSession.stepUpToken)
        .send({ idempotencyKey: suspendKey, reason: GOVERNED_SUSPEND_REASON })
        .expect(200);

      const reaSession = await issueMasterPrivilegedHttpSession(http, master);
      await request(http.app.getHttpServer())
        .post(globalAccountReactivatePath(targetId))
        .set('Authorization', `Bearer ${reaSession.accessToken}`)
        .set('x-step-up-token', reaSession.stepUpToken)
        .send({ idempotencyKey: `gl28h-rea-${randomUUID()}` })
        .expect(200);

      const otherSession = await issueMasterPrivilegedHttpSession(http, master);
      await request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${otherSession.accessToken}`)
        .set('x-step-up-token', otherSession.stepUpToken)
        .send({ idempotencyKey: `gl28h-sus2-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON })
        .expect(200);

      const replaySession = await issueMasterPrivilegedHttpSession(http, master);
      const replay = await request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${replaySession.accessToken}`)
        .set('x-step-up-token', replaySession.stepUpToken)
        .send({ idempotencyKey: suspendKey, reason: GOVERNED_SUSPEND_REASON })
        .expect(200);

      expect(replay.body.idempotentReplay).toBe(true);
      expect(replay.body.securityOperationId).toBe(first.body.securityOperationId);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).status,
      ).toBe(UserStatus.SUSPENDED);
    } finally {
      await http.app.close();
    }
  });
});