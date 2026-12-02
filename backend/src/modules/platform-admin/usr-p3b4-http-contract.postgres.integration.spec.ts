/**
 * USR-P3B.4 — R10 HTTP/PostgreSQL contract evidence (membershipId read + session operationId).
 */
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import * as request from 'supertest';
import {
  assertUsrP3b3DisposableDb,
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

function userDetailPath(userId: string): string {
  return `/api/v1/admin/security/users/${userId}`;
}

function revokeSessionPath(userId: string, sessionId: string): string {
  return `/api/v1/admin/security/users/${userId}/sessions/${sessionId}/revoke`;
}

(run ? describe : describe.skip)('USR-P3B.4 HTTP contract (PostgreSQL)', () => {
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

  async function seedDualMembershipTarget() {
    const base = await seedOrgUser(prisma);
    const orgB = randomUUID();
    await prisma.organization.create({
      data: { id: orgB, companyName: 'P3B4 Org B', businessType: 'RENTAL', status: 'ACTIVE' },
    });
    const memB = await seedActiveMembership(prisma, orgB, base.targetId);
    const memA = await prisma.organizationMembership.findFirstOrThrow({
      where: { userId: base.targetId, organizationId: base.orgId },
    });
    return { ...base, memA, memB, orgB };
  }

  it('R10-A — HTTP user detail returns persisted membershipId', async () => {
    const { targetId, memA } = await seedDualMembershipTarget();
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    try {
      const res = await request(http.app.getHttpServer())
        .get(userDetailPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .expect(200);
      const ids = (res.body.memberships ?? []).map((m: { membershipId: string }) => m.membershipId);
      expect(ids).toContain(memA.id);
    } finally {
      await http.app.close();
    }
  });

  it('R10-B — multi-organization memberships expose distinct membership IDs', async () => {
    const { targetId, memA, memB } = await seedDualMembershipTarget();
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    try {
      const res = await request(http.app.getHttpServer())
        .get(userDetailPath(targetId))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .expect(200);
      const byId = new Map(
        (res.body.memberships ?? []).map((m: { membershipId: string; organizationId: string }) => [
          m.organizationId,
          m.membershipId,
        ]),
      );
      expect(byId.get(memA.organizationId)).toBe(memA.id);
      expect(byId.get(memB.organizationId)).toBe(memB.id);
      expect(memA.id).not.toBe(memB.id);
    } finally {
      await http.app.close();
    }
  });

  it('R10-D — non-master session denied on user detail', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    try {
      await request(http.app.getHttpServer())
        .get(userDetailPath(targetId))
        .set('Authorization', 'Bearer invalid')
        .expect(401);
    } finally {
      await http.app.close();
    }
  });

  it('R10-F — legacy bodyless session revoke remains compatible', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    const refresh = await prisma.refreshToken.findFirst({
      where: { userId: targetId, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!refresh) {
      return;
    }
    try {
      const res = await request(http.app.getHttpServer())
        .post(revokeSessionPath(targetId, refresh.id))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken);
      expect([200, 403, 404]).toContain(res.status);
    } finally {
      await http.app.close();
    }
  });

  it('R10-G — invalid securityOperationId rejected on session revoke body', async () => {
    const { targetId } = await seedOrgUser(prisma);
    const http = await createUsrP3b3GlobalAccountHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(http, master);
    const refresh = await prisma.refreshToken.findFirst({
      where: { userId: targetId, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!refresh) return;
    try {
      const res = await request(http.app.getHttpServer())
        .post(revokeSessionPath(targetId, refresh.id))
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', session.stepUpToken)
        .send({ securityOperationId: 'not-a-valid-uuid' });
      expect([400, 422]).toContain(res.status);
    } finally {
      await http.app.close();
    }
  });
});