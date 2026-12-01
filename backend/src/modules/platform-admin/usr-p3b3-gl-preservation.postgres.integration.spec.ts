/**
 * USR-P3B.3 — GL21–GL23 preservation across global block + reactivate.
 */
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import {
  MembershipRole,
  MembershipStatus,
  MfaFactorType,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { encryptMfaSecret } from '@modules/iam-mfa/iam-mfa-crypto.util';
import { authenticator } from 'otplib';
import {
  assertUsrP3b3DisposableDb,
  createUsrP3b3Stack,
  GOVERNED_DEACTIVATE_REASON,
  GOVERNED_SUSPEND_REASON,
  seedActiveMembership,
  seedOrgUser,
  trustedInternalMaAuditReq,
  USR_P3B3_PG_OPT_IN,
  decodeAccessToken,
  issueOrgBoundSession,
} from './testing/usr-p3b3-pg.harness';

const run = process.env[USR_P3B3_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.3 GL preservation (PostgreSQL)', () => {
  jest.setTimeout(300_000);
  let prisma: PrismaClient;
  let lifecycle: ReturnType<typeof createUsrP3b3Stack>['globalAccountLifecycle'];
  let refresh: ReturnType<typeof createUsrP3b3Stack>['p2']['refresh'];
  let authority: ReturnType<typeof createUsrP3b3Stack>['p2']['authority'];
  const req = trustedInternalMaAuditReq;

  beforeAll(() => {
    assertUsrP3b3DisposableDb();
    prisma = new PrismaClient();
    const stack = createUsrP3b3Stack(prisma);
    lifecycle = stack.globalAccountLifecycle;
    refresh = stack.p2.refresh;
    authority = stack.p2.authority;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('GL21 — credential, MFA, and membership rows preserved across block and reactivate', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const passwordHash = await bcrypt.hash('GL21-Preserve-Passw0rd!', 10);
    await prisma.user.update({ where: { id: targetId }, data: { passwordHash } });
    const secret = authenticator.generateSecret();
    const factor = await prisma.userMfaFactor.create({
      data: {
        userId: targetId,
        factorType: MfaFactorType.TOTP,
        encryptedSecret: encryptMfaSecret(secret),
        label: 'gl21',
        verifiedAt: new Date(),
        enabledAt: new Date(),
      },
    });
    const memA = await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    const orgB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgB,
        companyName: 'GL21 Org B',
        businessType: 'RENTAL',
        status: OrganizationStatus.ACTIVE,
      },
    });
    const memB = await seedActiveMembership(prisma, orgB, targetId, MembershipRole.WORKER);

    const snap = {
      passwordHash,
      factorId: factor.id,
      encryptedSecret: factor.encryptedSecret,
      memberships: [
        { id: memA.id, status: memA.status, role: memA.role, membershipVersion: memA.membershipVersion },
        { id: memB.id, status: memB.status, role: memB.role, membershipVersion: memB.membershipVersion },
      ],
    };

    await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `gl21-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await lifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `gl21-rea-${randomUUID()}` },
      actorId,
      req,
    );

    const afterUser = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { passwordHash: true, status: true },
    });
    expect(afterUser.status).toBe(UserStatus.ACTIVE);
    expect(afterUser.passwordHash).toBe(snap.passwordHash);
    expect(await bcrypt.compare('GL21-Preserve-Passw0rd!', afterUser.passwordHash!)).toBe(true);

    const afterFactor = await prisma.userMfaFactor.findUniqueOrThrow({ where: { id: factor.id } });
    expect(afterFactor.encryptedSecret).toBe(snap.encryptedSecret);

    for (const expected of snap.memberships) {
      const row = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: expected.id } });
      expect(row.status).toBe(expected.status);
      expect(row.role).toBe(expected.role);
    }
  });

  it('GL22 — org-admin membership role preserved when one of two admins is deactivated', async () => {
    const actorId = randomUUID();
    const orgId = randomUUID();
    const adminA = randomUUID();
    const adminB = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: 'GL22 Org',
        businessType: 'RENTAL',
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
        {
          id: adminA,
          email: `adm-a-${adminA.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
        {
          id: adminB,
          email: `adm-b-${adminB.slice(0, 8)}@example.test`,
          platformRole: UserPlatformRole.USER,
          status: UserStatus.ACTIVE,
        },
      ],
    });
    const memA = await seedActiveMembership(prisma, orgId, adminA, MembershipRole.ORG_ADMIN);
    const memB = await seedActiveMembership(prisma, orgId, adminB, MembershipRole.ORG_ADMIN);

    await lifecycle.deactivateGlobalAccount(
      adminA,
      { idempotencyKey: `gl22-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );

    const rowA = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memA.id } });
    const rowB = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memB.id } });
    expect(rowA.role).toBe(MembershipRole.ORG_ADMIN);
    expect(rowB.role).toBe(MembershipRole.ORG_ADMIN);
    expect(rowA.status).toBe(MembershipStatus.ACTIVE);
    expect(rowB.status).toBe(MembershipStatus.ACTIVE);
  });

  it('GL23 — suspended membership does not regain access after global reactivate', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    const activeMem = await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    const orgSuspended = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgSuspended,
        companyName: 'GL23 Suspended Org',
        businessType: 'RENTAL',
        status: OrganizationStatus.ACTIVE,
      },
    });
    const suspendedMem = await seedActiveMembership(
      prisma,
      orgSuspended,
      targetId,
      MembershipRole.WORKER,
      MembershipStatus.SUSPENDED,
    );
    await lifecycle.deactivateGlobalAccount(
      targetId,
      { idempotencyKey: `gl23-dea-${randomUUID()}`, reason: GOVERNED_DEACTIVATE_REASON },
      actorId,
      req,
    );
    await lifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `gl23-rea-${randomUUID()}` },
      actorId,
      req,
    );

    const suspendedAfter = await prisma.organizationMembership.findUniqueOrThrow({
      where: { id: suspendedMem.id },
    });
    expect(suspendedAfter.status).toBe(MembershipStatus.SUSPENDED);
    const activeAfter = await prisma.organizationMembership.findUniqueOrThrow({
      where: { id: activeMem.id },
    });
    expect(activeAfter.status).toBe(MembershipStatus.ACTIVE);

    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { sessionVersion: true, securityVersion: true, status: true },
    });
    expect(live.status).toBe(UserStatus.ACTIVE);

    await expect(
      refresh.issueTokenPair(
        {
          id: targetId,
          email,
          platformRole: UserPlatformRole.USER,
          sessionVersion: live.sessionVersion,
          securityVersion: live.securityVersion,
        },
        {
          organizationId: orgSuspended,
          membershipId: suspendedMem.id,
          role: 'WORKER',
          membershipVersion: suspendedAfter.membershipVersion,
        },
      ),
    ).rejects.toThrow(/not active/i);

    const freshActive = await refresh.issueTokenPair(
      {
        id: targetId,
        email,
        platformRole: UserPlatformRole.USER,
        sessionVersion: live.sessionVersion,
        securityVersion: live.securityVersion,
      },
      {
        organizationId: orgId,
        membershipId: activeMem.id,
        role: 'WORKER',
        membershipVersion: activeAfter.membershipVersion,
      },
    );
    await authority.validateAccessJwt(decodeAccessToken(freshActive.accessToken) as never);
  });

  it('GL21b — all membership states and platform grants preserved across suspend and reactivate', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const email = (await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).email!;
    const passwordHash = await bcrypt.hash('GL21b-Preserve!', 10);
    await prisma.user.update({ where: { id: targetId }, data: { passwordHash } });
    async function membershipInStatus(status: MembershipStatus, label: string) {
      const organizationId = randomUUID();
      await prisma.organization.create({
        data: {
          id: organizationId,
          companyName: `GL21b ${label}`,
          businessType: 'RENTAL',
          status: OrganizationStatus.ACTIVE,
        },
      });
      return prisma.organizationMembership.create({
        data: {
          userId: targetId,
          organizationId,
          role: MembershipRole.WORKER,
          status,
        },
      });
    }

    const otherAdminId = randomUUID();
    await prisma.user.create({
      data: {
        id: otherAdminId,
        email: `gl21b-other-admin-${otherAdminId.slice(0, 8)}@example.test`,
        platformRole: UserPlatformRole.USER,
        status: UserStatus.ACTIVE,
      },
    });
    await seedActiveMembership(prisma, orgId, otherAdminId, MembershipRole.ORG_ADMIN);

    const memberships = {
      active: await seedActiveMembership(prisma, orgId, targetId, MembershipRole.ORG_ADMIN),
      invited: await membershipInStatus(MembershipStatus.INVITED, 'invited'),
      suspended: await membershipInStatus(MembershipStatus.SUSPENDED, 'suspended'),
      offboarding: await membershipInStatus(MembershipStatus.OFFBOARDING, 'offboarding'),
      removed: await membershipInStatus(MembershipStatus.REMOVED, 'removed'),
      reactivationRequired: await membershipInStatus(
        MembershipStatus.REACTIVATION_REQUIRED,
        'reactivation',
      ),
    };

    const snap = JSON.parse(JSON.stringify(memberships)) as typeof memberships;

    await lifecycle.suspendGlobalAccount(
      targetId,
      { idempotencyKey: `gl21b-sus-${randomUUID()}`, reason: GOVERNED_SUSPEND_REASON },
      actorId,
      req,
    );
    await lifecycle.reactivateGlobalAccount(
      targetId,
      { idempotencyKey: `gl21b-rea-${randomUUID()}` },
      actorId,
      req,
    );

    expect((await prisma.user.findUniqueOrThrow({ where: { id: targetId } })).passwordHash).toBe(
      passwordHash,
    );
    for (const key of Object.keys(snap) as (keyof typeof snap)[]) {
      const row = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: snap[key].id } });
      expect(row.status).toBe(snap[key].status);
      expect(row.role).toBe(snap[key].role);
    }

    const live = await prisma.user.findUniqueOrThrow({
      where: { id: targetId },
      select: { sessionVersion: true, securityVersion: true },
    });
    const activeAfter = await prisma.organizationMembership.findUniqueOrThrow({
      where: { id: memberships.active.id },
    });
    const eligible = await refresh.issueTokenPair(
      {
        id: targetId,
        email,
        platformRole: UserPlatformRole.USER,
        sessionVersion: live.sessionVersion,
        securityVersion: live.securityVersion,
      },
      {
        organizationId: orgId,
        membershipId: memberships.active.id,
        role: 'ORG_ADMIN',
        membershipVersion: activeAfter.membershipVersion,
      },
    );
    await authority.validateAccessJwt(decodeAccessToken(eligible.accessToken) as never);

    const removedAfter = await prisma.organizationMembership.findUniqueOrThrow({
      where: { id: memberships.removed.id },
    });
  const offboardingAfter = await prisma.organizationMembership.findUniqueOrThrow({
      where: { id: memberships.offboarding.id },
    });
    await expect(
      refresh.issueTokenPair(
        {
          id: targetId,
          email,
          platformRole: UserPlatformRole.USER,
          sessionVersion: live.sessionVersion,
          securityVersion: live.securityVersion,
        },
        {
          organizationId: memberships.removed.organizationId,
          membershipId: memberships.removed.id,
          role: 'WORKER',
          membershipVersion: removedAfter.membershipVersion,
        },
      ),
    ).rejects.toThrow();

    await expect(
      refresh.issueTokenPair(
        {
          id: targetId,
          email,
          platformRole: UserPlatformRole.USER,
          sessionVersion: live.sessionVersion,
          securityVersion: live.securityVersion,
        },
        {
          organizationId: memberships.offboarding.organizationId,
          membershipId: memberships.offboarding.id,
          role: 'WORKER',
          membershipVersion: offboardingAfter.membershipVersion,
        },
      ),
    ).rejects.toThrow();
  });
});