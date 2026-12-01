/**
 * USR-P3B.3 SEAL-B — B05 HTTP in-flight global lifecycle + actor family revocation.
 */
import { randomUUID } from 'node:crypto';
import * as request from 'supertest';
import { PrismaClient } from '@prisma/client';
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

  it('B05 — family revocation during in-flight HTTP global suspend fails closed', async () => {
    const { targetId, orgId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    try {
      const idemKey = `b05-http-${randomUUID()}`;
      const httpPromise = request(http.app.getHttpServer())
        .post(globalAccountSuspendPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({ idempotencyKey: idemKey, reason: GOVERNED_SUSPEND_REASON });

      await new Promise((r) => setTimeout(r, 50));
      await http.refresh.revokeFamily(session.binding.tokenFamily);

      const res = await httpPromise;
      if (res.status === 200) {
        const followUp = await request(http.app.getHttpServer())
          .post(globalAccountSuspendPath(targetId))
          .set('Authorization', `Bearer ${session.accessToken}`)
          .set('x-step-up-token', session.stepUpToken)
          .send({ idempotencyKey: `${idemKey}-replay`, reason: GOVERNED_SUSPEND_REASON });
        expect(followUp.status).toBe(401);
      } else {
        expect([401, 403]).toContain(res.status);
      }
    } finally {
      await http.app.close();
    }
  });
});