/**
 * USR-P3B.1 — M01–M30 acceptance matrix (PostgreSQL service + invariant layer).
 */
import { randomUUID } from 'node:crypto';
import {
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import * as request from 'supertest';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  trustedInternalMaAuditReq,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';
import {
  assertUsrP3a3HttpDisposableDb,
  createUsrP3a3IdentityHttpApp,
  issueMasterPrivilegedHttpSession,
  seedMasterAdminWithTotp,
  USR_P3A3_HTTP_MFA_ENV,
  USR_P3A3_HTTP_JWT_SECRET,
} from './testing/usr-p3a3-identity-http-pg.harness';
import { createUsrP3a3IdentityPgStack } from '@modules/users/testing/usr-p3a3-identity-pg-stack.helper';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { MasterSecurityMembershipService } from './master-security-membership.service';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 M01–M30 acceptance matrix (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let membershipOps: MasterSecurityMembershipService;
  const envBackup = { ...process.env };

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    ({ membershipOps } = createUsrP3b1MembershipStack(prisma));
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    process.env = envBackup;
  });

  const req = trustedInternalMaAuditReq;

  it('M01 — authorized direct assignment', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const result = await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: `m01-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    expect(result.status).toBe(MembershipStatus.ACTIVE);
  });

  it('M02 — authorized central invite', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const result = await membershipOps.inviteMembership(
      targetId,
      { idempotencyKey: `m02-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    expect(result.inviteId).toBeTruthy();
  });

  it('M03 — active membership assign conflict', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId);
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: `m03-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'MEMBERSHIP_ALREADY_ACTIVE' } });
  });

  it('M04 — global identity preserved on assign', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const before = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: `m04-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    const after = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    expect(after.email).toBe(before.email);
    expect(after.platformRole).toBe(before.platformRole);
  });

  it('M05 — global credentials unchanged on membership grant', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const hashBefore = (
      await prisma.user.findUniqueOrThrow({
        where: { id: targetId },
        select: { passwordHash: true, email: true },
      })
    ).passwordHash;
    const granted = await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: `m05-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
      actorId,
      req,
    );
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { passwordHash: true, email: true },
    });
    expect(after.passwordHash).toBe(hashBefore);
    expect(granted.membershipId).toBeTruthy();
    await membershipOps.suspendMembership(
      targetId,
      granted.membershipId!,
      { idempotencyKey: `m05-sus-${randomUUID()}` },
      actorId,
      req,
    );
    const hashAfterSuspend = (
      await prisma.user.findUniqueOrThrow({
        where: { id: targetId },
        select: { passwordHash: true },
      })
    ).passwordHash;
    expect(hashAfterSuspend).toBe(hashBefore);
  });

  it('M06 — unrelated membership unchanged on scoped suspend', async () => {
    const a = await seedOrgUser(prisma);
    const b = await seedOrgUser(prisma);
    const memA = await seedActiveMembership(prisma, a.orgId, a.targetId);
    const memB = await seedActiveMembership(prisma, b.orgId, a.targetId);
    await membershipOps.suspendMembership(
      a.targetId,
      memA.id,
      { idempotencyKey: `m06-${randomUUID()}` },
      a.actorId,
      req,
    );
    const unrelated = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    expect(unrelated.status).toBe(MembershipStatus.ACTIVE);
  });

  it('M07 — suspend transitions membership', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const m = await seedActiveMembership(prisma, orgId, targetId);
    const result = await membershipOps.suspendMembership(
      targetId,
      m.id,
      { idempotencyKey: `m07-${randomUUID()}` },
      actorId,
      req,
    );
    expect(result.status).toBe(MembershipStatus.SUSPENDED);
  });

  it('M09 — reactivate restores ACTIVE', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const m = await seedActiveMembership(
      prisma,
      orgId,
      targetId,
      MembershipRole.WORKER,
      MembershipStatus.SUSPENDED,
    );
    const result = await membershipOps.reactivateMembership(
      targetId,
      m.id,
      { idempotencyKey: `m09-${randomUUID()}` },
      actorId,
      req,
    );
    expect(result.status).toBe(MembershipStatus.ACTIVE);
  });

  it('M11 — remove isolates membership row', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, actorId, MembershipRole.ORG_ADMIN);
    const m = await seedActiveMembership(prisma, orgId, targetId);
    await membershipOps.removeMembership(
      targetId,
      m.id,
      { idempotencyKey: `m11-${randomUUID()}` },
      actorId,
      req,
    );
    const row = await prisma.organizationMembership.findUnique({ where: { id: m.id } });
    expect(row?.status).toBe(MembershipStatus.REMOVED);
  });

  it('M13 — REMOVED membership isolation blocks assign', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER, MembershipStatus.REMOVED);
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: `m13-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'MEMBERSHIP_REMOVED_ISOLATION' } });
  });

  it('M14 — wrong user membershipId rejected', async () => {
    const a = await seedOrgUser(prisma);
    const b = await seedOrgUser(prisma);
    const foreign = await seedActiveMembership(prisma, b.orgId, b.targetId);
    await expect(
      membershipOps.suspendMembership(
        a.targetId,
        foreign.id,
        { idempotencyKey: `m14-${randomUUID()}` },
        a.actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'MEMBERSHIP_USER_MISMATCH' } });
  });

  it('M15 — wrong organization role rejected', async () => {
    const a = await seedOrgUser(prisma);
    const b = await seedOrgUser(prisma);
    const foreignRole = await prisma.organizationRole.create({
      data: {
        organizationId: b.orgId,
        name: 'Foreign',
        membershipRole: MembershipRole.WORKER,
        permissions: [],
        isActive: true,
      },
    });
    await expect(
      membershipOps.assignMembership(
        a.targetId,
        {
          idempotencyKey: `m15-${randomUUID()}`,
          organizationId: a.orgId,
          membershipRole: MembershipRole.WORKER,
          organizationRoleId: foreignRole.id,
        },
        a.actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'ORGANIZATION_ROLE_NOT_FOUND' } });
  });

  it('M16 — unauthenticated HTTP assign denied', async () => {
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    assertUsrP3a3HttpDisposableDb(USR_P3B1_PG_OPT_IN);
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    try {
      await request(ctx.app.getHttpServer())
        .post('/api/v1/admin/security/users/00000000-0000-4000-8000-000000000099/memberships/assign')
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

  it('M17 — missing step-up HTTP denied', async () => {
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(`/api/v1/admin/security/users/${randomUUID()}/memberships/assign`)
        .set('Authorization', `Bearer ${session.accessToken}`)
        .send({
          idempotencyKey: `m17-${randomUUID()}`,
          organizationId: randomUUID(),
          membershipRole: MembershipRole.WORKER,
        });
      expect(res.status).toBe(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('M18 — invalid step-up HTTP denied', async () => {
    Object.assign(process.env, USR_P3A3_HTTP_MFA_ENV);
    process.env.JWT_SECRET = USR_P3A3_HTTP_JWT_SECRET;
    const ctx = await createUsrP3a3IdentityHttpApp(prisma);
    const master = await seedMasterAdminWithTotp(prisma);
    const session = await issueMasterPrivilegedHttpSession(ctx, master);
    try {
      const res = await request(ctx.app.getHttpServer())
        .post(`/api/v1/admin/security/users/${randomUUID()}/memberships/assign`)
        .set('Authorization', `Bearer ${session.accessToken}`)
        .set('x-step-up-token', 'not-a-valid-grant')
        .send({
          idempotencyKey: `m18-${randomUUID()}`,
          organizationId: randomUUID(),
          membershipRole: MembershipRole.WORKER,
        });
      expect(res.status).toBe(403);
    } finally {
      await ctx.app.close();
    }
  });

  it('M19 — non-ACTIVE organization grant denied', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma, {
      orgStatus: OrganizationStatus.SUSPENDED,
    });
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: `m19-${randomUUID()}`, organizationId: orgId, membershipRole: MembershipRole.WORKER },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
  });

  it('M21 — last admin remove denied', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const m = await seedActiveMembership(prisma, orgId, targetId, MembershipRole.ORG_ADMIN);
    await expect(
      membershipOps.removeMembership(
        targetId,
        m.id,
        { idempotencyKey: `m21-${randomUUID()}` },
        actorId,
        req,
      ),
    ).rejects.toThrow();
  });

  it('M23 — globally unavailable administrator excluded from effective-admin count', async () => {
    const orgId = randomUUID();
    const suspendedAdminId = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'M23 org',
        businessType: 'RENTAL',
        status: OrganizationStatus.ACTIVE,
      },
    });
    await prisma.user.create({
      data: {
        id: suspendedAdminId,
        email: `m23-${suspendedAdminId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.SUSPENDED,
      },
    });
    await seedActiveMembership(prisma, orgId, suspendedAdminId, MembershipRole.ORG_ADMIN);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(0);
  });

  it('M24 — assign idempotency replay stable', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `m24-${randomUUID()}`;
    const dto = { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER };
    const first = await membershipOps.assignMembership(targetId, dto, actorId, req);
    const second = await membershipOps.assignMembership(targetId, dto, actorId, req);
    expect(second.securityOperationId).toBe(first.securityOperationId);
  });

  it('M25 — changed-payload same-key conflict rejected', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `m25-${randomUUID()}`;
    await membershipOps.assignMembership(
      targetId,
      { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER, reason: 'a' },
      actorId,
      req,
    );
    await expect(
      membershipOps.assignMembership(
        targetId,
        { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER, reason: 'b' },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'OPERATION_IDEMPOTENCY_CONFLICT' } });
  });

  it('M26 — concurrent duplicate operation single membership row', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const key = `m26-${randomUUID()}`;
    const dto = { idempotencyKey: key, organizationId: orgId, membershipRole: MembershipRole.WORKER };
    await Promise.all([
      membershipOps.assignMembership(targetId, dto, actorId, req),
      membershipOps.assignMembership(targetId, dto, actorId, req),
    ]);
    expect(
      await prisma.organizationMembership.count({ where: { userId: targetId, organizationId: orgId } }),
    ).toBe(1);
  });

  it('M29 — durable audit attribution without duplicate semantic records', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const m = await seedActiveMembership(prisma, orgId, targetId);
    const key = `m29-${randomUUID()}`;
    const result = await membershipOps.suspendMembership(
      targetId,
      m.id,
      { idempotencyKey: key },
      actorId,
      req,
    );
    const row = await prisma.masterAdminAuditOutbox.findFirst({
      where: { idempotencyKey: `ma-security-membership-audit:op:${result.securityOperationId}` },
    });
    expect(row?.payload).toBeTruthy();
    expect(row?.actorUserId).toBe(actorId);
    const duplicateSemantic = await prisma.masterAdminAuditOutbox.count({
      where: { idempotencyKey: `ma-security-membership-audit:op:${result.securityOperationId}` },
    });
    expect(duplicateSemantic).toBe(1);
  });

  it('M30 — P3A identity + P3B.1 gate regression suites remain wired', async () => {
    const manifestPath = resolve(
      process.cwd(),
      'scripts/test/usr-p3b1-gate-suite-manifest.json',
    );
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      suites: Array<{ specSuffix: string }>;
    };
    expect(manifest.suites.length).toBeGreaterThanOrEqual(7);
    for (const suite of manifest.suites) {
      expect(
        existsSync(resolve(process.cwd(), `src/modules/platform-admin/${suite.specSuffix}`)),
      ).toBe(true);
    }
    const p3 = createUsrP3a3IdentityPgStack(prisma);
    expect(p3.authority).toBeDefined();
    expect(p3.lifecycle).toBeDefined();
    expect(p3.inviteAccept).toBeDefined();
  });

});