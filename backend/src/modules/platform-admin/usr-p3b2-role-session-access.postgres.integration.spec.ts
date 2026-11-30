/**
 * USR-P3B.2 — permission downgrade session semantics (RP16–RP18).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, PrismaClient, UserPlatformRole, UserStatus } from '@prisma/client';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
  seedP3b2WorkerContext,
  USR_P3B2_PG_OPT_IN,
} from './testing/usr-p3b2-pg.harness';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1SessionEvidenceStack,
  decodeAccessToken,
  issueOrgBoundSession,
  seedActiveMembership,
  USR_P3B1_JWT_SECRET,
} from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 role session access (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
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
    const stack = createUsrP3b2Stack(prisma);
    roleOps = stack.roleOps;
    roleService = stack.roleService;
    roleVersion = stack.roleVersion;
    const sessionStack = createUsrP3b1SessionEvidenceStack(prisma);
    refresh = sessionStack.p2.refresh;
    authority = sessionStack.p2.authority;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function seedAdminSession() {
    const { orgId, actorId, targetId, mem, req } = await seedP3b2WorkerContext(
      prisma,
      roleService,
      roleVersion,
    );
    const reserveAdminId = randomUUID();
    await prisma.user.create({
      data: {
        id: reserveAdminId,
        email: `reserve-${reserveAdminId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await seedActiveMembership(prisma, orgId, reserveAdminId, MembershipRole.ORG_ADMIN);
    const adminRole = await findOrgRole(prisma, orgId, MembershipRole.ORG_ADMIN);
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `pre-admin-${randomUUID()}`, organizationRoleId: adminRole!.id },
      actorId,
      req,
    );
    const updated = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    const email = `target-${targetId.slice(0, 8)}@example.test`;
    const session = await issueOrgBoundSession(refresh, {
      userId: targetId,
      email,
      organizationId: orgId,
      membershipId: mem.id,
      membershipVersion: updated.membershipVersion,
      role: MembershipRole.ORG_ADMIN,
    });
    await authority.validateAccessJwt(decodeAccessToken(session.accessToken) as never);
    return { orgId, actorId, targetId, mem, req, session, workerRole: await findOrgRole(prisma, orgId, MembershipRole.WORKER) };
  }

  it('RP16 — immediate protected access denial after permission downgrade', async () => {
    const { actorId, targetId, mem, req, session, workerRole } = await seedAdminSession();
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `rp16-${randomUUID()}`, organizationRoleId: workerRole!.id },
      actorId,
      req,
    );
    await expect(
      authority.validateAccessJwt(decodeAccessToken(session.accessToken) as never),
    ).rejects.toThrow();
  });

  it('RP17 — refresh cannot restore removed privileges after downgrade', async () => {
    const { actorId, targetId, mem, req, session, workerRole } = await seedAdminSession();
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `rp17-${randomUUID()}`, organizationRoleId: workerRole!.id },
      actorId,
      req,
    );
    await expect(refresh.rotate(session.refreshToken)).rejects.toThrow(/no longer valid/i);
  });

  it('RP18 — fresh session reflects downgraded permission parity', async () => {
    const { orgId, actorId, targetId, mem, req, workerRole } = await seedAdminSession();
    await roleOps.changeMembershipRole(
      targetId,
      mem.id,
      { idempotencyKey: `rp18-${randomUUID()}`, organizationRoleId: workerRole!.id },
      actorId,
      req,
    );
    const updated = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
    const email = `target-${targetId.slice(0, 8)}@example.test`;
    const fresh = await issueOrgBoundSession(refresh, {
      userId: targetId,
      email,
      organizationId: orgId,
      membershipId: mem.id,
      membershipVersion: updated.membershipVersion,
      role: MembershipRole.WORKER,
    });
    const claims = decodeAccessToken(fresh.accessToken);
    await authority.validateAccessJwt(claims as never);
    const view = await roleOps.getMembershipRoleAccess(targetId, mem.id);
    expect(view.membership.membershipRole).toBe(MembershipRole.WORKER);
    expect(view.permissions.usableAccess).toBe(true);
  });
});