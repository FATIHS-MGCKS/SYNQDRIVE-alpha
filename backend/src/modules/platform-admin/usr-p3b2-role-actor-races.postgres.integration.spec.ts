/**
 * USR-P3B.2 — privileged actor token-family race during role mutation (RP15).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, PrismaClient } from '@prisma/client';
import { acquireOrgSessionWriteLock } from '@modules/auth/refresh-token-session-concurrency';
import { waitUntilOrgAdvisoryLockWaiters } from '@modules/users/testing/usr-p2-deterministic-concurrency.helper';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  seedP3b2WorkerContext,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import {
  admittedMaAuditReq,
  assertUsrP3b1DisposableDb,
  createUsrP3b1SessionEvidenceStack,
  decodeAccessToken,
  seedMaActorRefreshFamily,
  USR_P3B1_JWT_SECRET,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 role actor races (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let prismaB: PrismaClient;
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleService: ReturnType<typeof createUsrP3b2Stack>['roleService'];
  let roleVersion: ReturnType<typeof createUsrP3b2Stack>['roleVersion'];
  let refresh: ReturnType<typeof createUsrP3b1SessionEvidenceStack>['p2']['refresh'];
  let authority: ReturnType<typeof createUsrP3b1SessionEvidenceStack>['p2']['authority'];

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    process.env.JWT_SECRET = USR_P3B1_JWT_SECRET;
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    const stack = createUsrP3b2Stack(prisma);
    roleOps = stack.roleOps;
    roleService = stack.roleService;
    roleVersion = stack.roleVersion;
    const sessionStack = createUsrP3b1SessionEvidenceStack(prisma);
    refresh = sessionStack.p2.refresh;
    authority = sessionStack.p2.authority;
  });

  afterAll(async () => {
    await prismaB?.$disconnect();
    await prisma?.$disconnect();
  });

  it('RP15 — family revocation during role mutation admission', async () => {
    const { orgId, actorId, actorEmail, targetId, mem } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    const actorBefore = await prisma.user.findUniqueOrThrow({
      where: { id: actorId },
      select: { securityVersion: true, sessionVersion: true },
    });
    const stale = await seedMaActorRefreshFamily(refresh, {
      id: actorId,
      email: actorEmail,
      securityVersion: actorBefore.securityVersion,
      sessionVersion: actorBefore.sessionVersion,
    });
    const other = await seedMaActorRefreshFamily(refresh, {
      id: actorId,
      email: actorEmail,
      securityVersion: actorBefore.securityVersion,
      sessionVersion: actorBefore.sessionVersion,
    });
    const admitted = admittedMaAuditReq(actorId, {
      securityVersion: actorBefore.securityVersion,
      sessionVersion: actorBefore.sessionVersion,
      tokenFamily: stale.tokenFamily,
    });
    delete (admitted as { trustedInternalExecution?: boolean }).trustedInternalExecution;
    const rolePromise = roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `rp15-${randomUUID()}`, organizationRoleId: adminRole!.id },
      actorId,
      admitted,
    );
    await prisma.$transaction(
      async (tx) => {
        await acquireOrgSessionWriteLock(tx, orgId);
        await waitUntilOrgAdvisoryLockWaiters(prismaB, orgId, 1, { timeoutMs: 90_000 });
        await refresh.revokeFamily(stale.tokenFamily);
      },
      { timeout: 120_000, maxWait: 120_000 },
    );
    await expect(rolePromise).rejects.toMatchObject({
      response: { code: 'PRIVILEGED_ACTOR_TOKEN_FAMILY_REVOKED' },
    });
    const row = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    expect(row.organizationRoleId).not.toBe(adminRole!.id);
    await authority.validateAccessJwt(decodeAccessToken(other.accessToken) as never);
  });
});