/**
 * USR-P3B.3 SEAL-B — B03 GL26 canonical global vs membership/role contention (PAIR A–E).
 */
import { randomUUID } from 'node:crypto';
import {
  BusinessType,
  MembershipRole,
  MembershipStatus,
  OrganizationRoleAssignmentMode,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { countEffectiveOrgAdmins } from '@modules/users/org-admin-protection.util';
import { OrganizationRoleChangeService } from '@modules/users/organization-role-change.service';
import { UserAccessAuditService } from '@modules/users/user-access-audit.service';
import { createUsrP2PgIamStack } from '@modules/users/testing/usr-p2-pg-iam-stack.helper';
import { LAST_ORG_ADMIN_MESSAGE } from '@shared/auth/permission.constants';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
} from './testing/usr-p3b3-pg.harness';
import {
  assertUsrP3b2DisposableDb,
  createUsrP3b2Stack,
  findOrgRole,
} from './testing/usr-p3b2-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 SEAL-B GL26 contention (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let lifecycle: ReturnType<typeof createUsrP3b3Stack>['globalAccountLifecycle'];
  let membershipOps: ReturnType<typeof createUsrP3b3Stack>['membershipOps'];
  let roleService: ReturnType<typeof createUsrP3b3Stack>['roleService'];
  let roleOps: ReturnType<typeof createUsrP3b2Stack>['roleOps'];
  let roleVersion: ReturnType<typeof createUsrP3b2Stack>['roleVersion'];
  let roleChange: OrganizationRoleChangeService;
  const req = trustedInternalMaAuditReq;

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    assertUsrP3b2DisposableDb();
    prisma = new PrismaClient();
    const stack = createUsrP3b3Stack(prisma);
    lifecycle = stack.globalAccountLifecycle;
    membershipOps = stack.membershipOps;
    roleService = stack.roleService;
    const p3b2 = createUsrP3b2Stack(prisma);
    roleOps = p3b2.roleOps;
    roleVersion = p3b2.roleVersion;
    const p2 = createUsrP2PgIamStack(prisma, 'usr-p3b3-seal-b-gl26');
    const audit = new UserAccessAuditService(prisma as never);
    roleChange = new OrganizationRoleChangeService(
      prisma as never,
      roleVersion,
      p2.sessionPolicy,
      audit,
    );
    jest
      .spyOn(UserAccessAuditService.prototype, 'record')
      .mockImplementation(() => Promise.resolve());
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await prisma?.$disconnect();
  });

  type UserSnap = { status: UserStatus; securityVersion: number; sessionVersion: number };
  type MemSnap = {
    id: string;
    membershipVersion: number;
    status: MembershipStatus;
    organizationRoleId: string | null;
    role: MembershipRole;
  };

  async function seedTwoEffectiveAdmins() {
    const orgId = randomUUID();
    const actorId = randomUUID();
    const adminA = randomUUID();
    const adminB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'GL26 two-admin org',
        businessType: BusinessType.RENTAL,
        status: OrganizationStatus.ACTIVE,
      },
    });
    await prisma.user.createMany({
      data: [
        {
          id: actorId,
          email: `ma-${actorId.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.MASTER_ADMIN,
          status: UserStatus.ACTIVE,
        },
        ...[adminA, adminB].map((id) => ({
          id,
          email: `adm-${id.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        })),
      ],
    });
    await roleService.ensureDefaultRoles(orgId, actorId);
    const memA = await seedActiveMembership(prisma, orgId, adminA, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgId, adminB, MembershipRole.ORG_ADMIN);
    expect(await countEffectiveOrgAdmins(prisma, orgId)).toBe(2);
    return { orgId, actorId, adminA, adminB, memA, memB };
  }

  async function snapUser(userId: string): Promise<UserSnap> {
    return prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { status: true, securityVersion: true, sessionVersion: true },
    });
  }

  async function snapMem(memId: string): Promise<MemSnap> {
    return prisma.organizationMembership.findUniqueOrThrow({
      where: { id: memId },
      select: {
        id: true,
        membershipVersion: true,
        status: true,
        organizationRoleId: true,
        role: true,
      },
    });
  }

  function expectLastAdminDenied(err: unknown) {
    const msg =
      (err as { message?: string })?.message ??
      (err as { response?: { message?: string } })?.response?.message ??
      String(err);
    expect(msg).toMatch(new RegExp(LAST_ORG_ADMIN_MESSAGE, 'i'));
  }

  function expectPairEDenied(err: unknown) {
    const msg =
      (err as { message?: string })?.message ??
      (err as { response?: { message?: string } })?.response?.message ??
      String(err);
    expect(msg).toMatch(
      new RegExp(
        `${LAST_ORG_ADMIN_MESSAGE}|last effective organization admin|Publication security requirements changed|preview`,
        'i',
      ),
    );
  }

  async function runOrderedRace(
    ctx: Awaited<ReturnType<typeof seedTwoEffectiveAdmins>>,
    winner: () => Promise<unknown>,
    loser: () => Promise<unknown>,
    loserUserId: string,
    loserMemId: string,
    deny: (err: unknown) => void = expectLastAdminDenied,
    winnerStartsFirst: boolean,
  ) {
    const beforeLoserUser = await snapUser(loserUserId);
    const beforeLoserMem = await snapMem(loserMemId);
    if (winnerStartsFirst) {
      await winner();
      try {
        await loser();
        throw new Error('loser operation must reject');
      } catch (e) {
        deny(e);
      }
    } else {
      const loserInflight = loser();
      await winner();
      try {
        await loserInflight;
        throw new Error('loser operation must reject');
      } catch (e) {
        deny(e);
      }
    }
    expect(await snapUser(loserUserId)).toEqual(beforeLoserUser);
    expect(await snapMem(loserMemId)).toEqual(beforeLoserMem);
    expect(await countEffectiveOrgAdmins(prisma, ctx.orgId)).toBe(1);
  }

  const suspendA = (ctx: Awaited<ReturnType<typeof seedTwoEffectiveAdmins>>, k: string) => () =>
    lifecycle.suspendGlobalAccount(
      ctx.adminA,
      { idempotencyKey: k, reason: GOVERNED_SUSPEND_REASON },
      ctx.actorId,
      req,
    );

  const deactivateA = (ctx: Awaited<ReturnType<typeof seedTwoEffectiveAdmins>>, k: string) => () =>
    lifecycle.deactivateGlobalAccount(
      ctx.adminA,
      { idempotencyKey: k, reason: GOVERNED_DEACTIVATE_REASON },
      ctx.actorId,
      req,
    );

  const suspendB = (ctx: Awaited<ReturnType<typeof seedTwoEffectiveAdmins>>, k: string) => () =>
    lifecycle.suspendGlobalAccount(
      ctx.adminB,
      { idempotencyKey: k, reason: GOVERNED_SUSPEND_REASON },
      ctx.actorId,
      req,
    );

  const memSuspendB = (ctx: Awaited<ReturnType<typeof seedTwoEffectiveAdmins>>, k: string) => () =>
    membershipOps.suspendMembership(
      ctx.adminB,
      ctx.memB.id,
      { idempotencyKey: k },
      ctx.actorId,
      req,
    );

  const memRemoveB = (ctx: Awaited<ReturnType<typeof seedTwoEffectiveAdmins>>, k: string) => () =>
    membershipOps.removeMembership(
      ctx.adminB,
      ctx.memB.id,
      { idempotencyKey: k },
      ctx.actorId,
      req,
    );

  it('B03 PAIR A order 1 — global suspend A vs membership suspend B (global admitted first)', async () => {
    const ctx = await seedTwoEffectiveAdmins();
    await runOrderedRace(
      ctx,
      suspendA(ctx, `b03a-g1-${randomUUID()}`),
      memSuspendB(ctx, `b03a-m1-${randomUUID()}`),
      ctx.adminB,
      ctx.memB.id,
      expectLastAdminDenied,
      true,
    );
  });

  it('B03 PAIR A order 2 — membership suspend B vs global suspend A (membership admitted first)', async () => {
    const ctx = await seedTwoEffectiveAdmins();
    await runOrderedRace(
      ctx,
      memSuspendB(ctx, `b03a-m2-${randomUUID()}`),
      suspendA(ctx, `b03a-g2-${randomUUID()}`),
      ctx.adminA,
      ctx.memA.id,
      expectLastAdminDenied,
      true,
    );
  });

  it('B03 PAIR B order 1 — global suspend A vs membership remove B', async () => {
    const ctx = await seedTwoEffectiveAdmins();
    await runOrderedRace(
      ctx,
      suspendA(ctx, `b03b-g1-${randomUUID()}`),
      memRemoveB(ctx, `b03b-r1-${randomUUID()}`),
      ctx.adminB,
      ctx.memB.id,
      expectLastAdminDenied,
      true,
    );
  });

  it('B03 PAIR B order 2 — membership remove B vs global suspend A', async () => {
    const ctx = await seedTwoEffectiveAdmins();
    await runOrderedRace(
      ctx,
      memRemoveB(ctx, `b03b-r2-${randomUUID()}`),
      suspendA(ctx, `b03b-g2-${randomUUID()}`),
      ctx.adminA,
      ctx.memA.id,
      expectLastAdminDenied,
      true,
    );
  });

  it('B03 PAIR C order 1 — global suspend A vs role downgrade B', async () => {
    const ctx = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, ctx.orgId, MembershipRole.WORKER);
    await runOrderedRace(
      ctx,
      suspendA(ctx, `b03c-g1-${randomUUID()}`),
      () =>
        roleOps.changeMembershipRole(
          ctx.adminB,
          ctx.memB.id,
          { idempotencyKey: `b03c-d1-${randomUUID()}`, organizationRoleId: workerRole!.id },
          ctx.actorId,
          req,
        ),
      ctx.adminB,
      ctx.memB.id,
      expectLastAdminDenied,
      true,
    );
  });

  it('B03 PAIR C order 2 — role downgrade B vs global suspend A', async () => {
    const ctx = await seedTwoEffectiveAdmins();
    const workerRole = await findOrgRole(prisma, ctx.orgId, MembershipRole.WORKER);
    await runOrderedRace(
      ctx,
      () =>
        roleOps.changeMembershipRole(
          ctx.adminB,
          ctx.memB.id,
          { idempotencyKey: `b03c-d2-${randomUUID()}`, organizationRoleId: workerRole!.id },
          ctx.actorId,
          req,
        ),
      suspendA(ctx, `b03c-g2-${randomUUID()}`),
      ctx.adminA,
      ctx.memA.id,
      expectLastAdminDenied,
      true,
    );
  });

  it('B03 PAIR D order 1 — global deactivate A vs global suspend B', async () => {
    const ctx = await seedTwoEffectiveAdmins();
    await runOrderedRace(
      ctx,
      deactivateA(ctx, `b03d-g1-${randomUUID()}`),
      suspendB(ctx, `b03d-g2-${randomUUID()}`),
      ctx.adminB,
      ctx.memB.id,
      expectLastAdminDenied,
      true,
    );
  });

  it('B03 PAIR D order 2 — global suspend B vs global deactivate A', async () => {
    const ctx = await seedTwoEffectiveAdmins();
    await runOrderedRace(
      ctx,
      suspendB(ctx, `b03d-g3-${randomUUID()}`),
      deactivateA(ctx, `b03d-g4-${randomUUID()}`),
      ctx.adminA,
      ctx.memA.id,
      expectLastAdminDenied,
      true,
    );
  });

  async function seedPairEDesk() {
    const ctx = await seedTwoEffectiveAdmins();
    const custom = await roleService.createRole(
      ctx.orgId,
      {
        name: 'PAIR E desk',
        membershipRole: MembershipRole.WORKER,
        permissions: { 'users-roles': { read: true, write: true, manage: true } },
      },
      ctx.actorId,
    );
    await roleVersion.createApprovedVersion(ctx.orgId, custom.id, ctx.actorId, { changeReason: 'B03E' });
    await roleVersion.assignRoleToMembership(ctx.orgId, ctx.memB.id, custom.id, ctx.actorId, {
      assignmentMode: OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION,
    });
    expect(await countEffectiveOrgAdmins(prisma, ctx.orgId)).toBe(2);
    const changes = { permissions: { 'users-roles': { read: true, write: false, manage: false } } };
    const preview = await roleChange.previewRoleChange(ctx.orgId, custom.id, changes, ctx.actorId);
    const apply = (key: string) =>
      roleChange.applyRoleChange(
        ctx.orgId,
        custom.id,
        {
          previewHash: preview.previewHash,
          expectedRoleVersion: preview.currentVersionNumber,
          reason: 'B03E apply',
          idempotencyKey: key,
          changes,
        },
        ctx.actorId,
      );
    return { ...ctx, apply };
  }

  it('B03 PAIR E order 1 — global suspend A vs applyRoleChange removing B admin', async () => {
    const ctx = await seedPairEDesk();
    await runOrderedRace(
      ctx,
      suspendA(ctx, `b03e-g1-${randomUUID()}`),
      () => ctx.apply(`b03e-a1-${randomUUID()}`),
      ctx.adminB,
      ctx.memB.id,
      expectPairEDenied,
      true,
    );
  });

  it('B03 PAIR E order 2 — applyRoleChange vs global suspend A', async () => {
    const ctx = await seedPairEDesk();
    await runOrderedRace(
      ctx,
      () => ctx.apply(`b03e-a2-${randomUUID()}`),
      suspendA(ctx, `b03e-g2-${randomUUID()}`),
      ctx.adminA,
      ctx.memA.id,
      expectPairEDenied,
      true,
    );
  });
});