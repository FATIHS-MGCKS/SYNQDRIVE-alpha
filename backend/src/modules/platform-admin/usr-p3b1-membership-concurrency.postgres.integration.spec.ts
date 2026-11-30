/**
 * USR-P3B.1 — membership lifecycle concurrency (PostgreSQL).
 */
import { randomUUID } from 'node:crypto';
import { MembershipRole, MembershipStatus, OrganizationStatus, PrismaClient } from '@prisma/client';
import {
  assertUsrP3b1DisposableDb,
  createUsrP3b1MembershipStack,
  trustedInternalMaAuditReq,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B1_PG_OPT_IN,
} from './testing/usr-p3b1-pg.harness';
import type { MasterSecurityMembershipService } from './master-security-membership.service';

const run = process.env[USR_P3B1_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.1 membership concurrency (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  let prisma: PrismaClient;
  let membershipOps: MasterSecurityMembershipService;

  beforeAll(() => {
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
    ({ membershipOps } = createUsrP3b1MembershipStack(prisma));
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const req = trustedInternalMaAuditReq;

  it('C04 — concurrent suspend versus suspend: exactly one winning mutation', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const membership = await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    const results = await Promise.allSettled([
      membershipOps.suspendMembership(
        targetId,
        membership.id,
        { idempotencyKey: `c04-a-${randomUUID()}` },
        actorId,
        req,
      ),
      membershipOps.suspendMembership(
        targetId,
        membership.id,
        { idempotencyKey: `c04-b-${randomUUID()}` },
        actorId,
        req,
      ),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled').length;
    expect(fulfilled).toBe(1);
    const row = await prisma.organizationMembership.findUnique({ where: { id: membership.id } });
    expect(row?.status).toBe(MembershipStatus.SUSPENDED);
    expect(row!.membershipVersion).toBeGreaterThan(membership.membershipVersion);
  });

  it('C04 — concurrent remove versus remove: one winner under org-admin pair', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await seedActiveMembership(prisma, orgId, actorId, MembershipRole.ORG_ADMIN);
    const workerMembership = await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    const results = await Promise.allSettled([
      membershipOps.removeMembership(
        targetId,
        workerMembership.id,
        { idempotencyKey: `c04-rm-a-${randomUUID()}` },
        actorId,
        req,
      ),
      membershipOps.removeMembership(
        targetId,
        workerMembership.id,
        { idempotencyKey: `c04-rm-b-${randomUUID()}` },
        actorId,
        req,
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    const row = await prisma.organizationMembership.findUnique({ where: { id: workerMembership.id } });
    expect(row?.status).toBe(MembershipStatus.REMOVED);
  });

  it('C04 — suspend versus remove: ordered terminal state is REMOVED', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    const membership = await seedActiveMembership(prisma, orgId, targetId, MembershipRole.WORKER);
    await seedActiveMembership(prisma, orgId, actorId, MembershipRole.ORG_ADMIN);
    await membershipOps.suspendMembership(
      targetId,
      membership.id,
      { idempotencyKey: `c04-s-${randomUUID()}` },
      actorId,
      req,
    );
    await membershipOps.removeMembership(
      targetId,
      membership.id,
      { idempotencyKey: `c04-r-${randomUUID()}` },
      actorId,
      req,
    );
    const row = await prisma.organizationMembership.findUnique({ where: { id: membership.id } });
    expect(row?.status).toBe(MembershipStatus.REMOVED);
  });

  it('C04 — organization suspension versus assign: grant denied', async () => {
    const { orgId, actorId, targetId } = await seedOrgUser(prisma);
    await prisma.organization.update({
      where: { id: orgId },
      data: { status: OrganizationStatus.SUSPENDED },
    });
    await expect(
      membershipOps.assignMembership(
        targetId,
        {
          idempotencyKey: `c04-org-${randomUUID()}`,
          organizationId: orgId,
          membershipRole: MembershipRole.WORKER,
        },
        actorId,
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'ORGANIZATION_NOT_ACTIVE' } });
  });
});