import { MembershipRole, PrismaClient } from '@prisma/client';
import type { OrganizationRoleService } from '@modules/users/organization-role.service';
import { MasterSecurityMembershipRoleService } from '../master-security-membership-role.service';
import { OrganizationRoleVersionService } from '@modules/users/organization-role-version.service';
import { createUsrP2PgIamStack } from '@modules/users/testing/usr-p2-pg-iam-stack.helper';
import {
  createUsrP3b1MembershipStack,
  createUsrP3b1SessionEvidenceStack,
  defaultMaAuditReq,
  seedActiveMembership,
  seedOrgUser,
  USR_P3B1_JWT_SECRET,
  USR_P3B1_PG_OPT_IN,
} from './usr-p3b1-pg.harness';

export const USR_P3B2_PG_OPT_IN = 'USR_P3B2_CENTRAL_ROLES_PG';

export function assertUsrP3b2DisposableDb(): void {
  const url = process.env.DATABASE_URL ?? '';
  let host = '';
  try {
    host = new URL(url.replace(/^postgres:/, 'postgresql:')).hostname;
  } catch {
    throw new Error('DATABASE_URL must be a valid postgres URL');
  }
  const dbName = url.split('/').pop()?.split('?')[0] ?? '';
  if (!['127.0.0.1', 'localhost'].includes(host) || !/^usr_p2_[a-z0-9_]+$/.test(dbName)) {
    throw new Error('DATABASE_URL must target disposable loopback usr_p2_* test DB');
  }
}

export function createUsrP3b2Stack(prisma: PrismaClient) {
  const base = createUsrP3b1MembershipStack(prisma);
  const p2 = createUsrP2PgIamStack(prisma, USR_P3B1_JWT_SECRET);
  const roleVersion = new OrganizationRoleVersionService(prisma as never);
  const roleOps = new MasterSecurityMembershipRoleService(
    prisma as never,
    roleVersion,
    p2.sessionPolicy,
    base.stack.auditDelivery,
    base.stack.iamAudit,
  );
  return {
    ...base,
    p2,
    roleOps,
    roleVersion,
  };
}

export function roleChangePath(userId: string, membershipId: string) {
  return `/api/v1/admin/security/users/${userId}/memberships/${membershipId}/role`;
}

export function roleAccessPath(userId: string, membershipId: string) {
  return `/api/v1/admin/security/users/${userId}/memberships/${membershipId}/role-access`;
}

/** Worker membership with default roles provisioned — common P3B.2 seed. */
export async function seedP3b2WorkerContext(
  prisma: PrismaClient,
  roleService: OrganizationRoleService,
  roleVersion: OrganizationRoleVersionService,
) {
  const seed = await seedOrgUser(prisma);
  await roleService.ensureDefaultRoles(seed.orgId, seed.actorId);
  let mem = await seedActiveMembership(prisma, seed.orgId, seed.targetId);
  const workerRole = await prisma.organizationRole.findFirst({
    where: {
      organizationId: seed.orgId,
      membershipRole: MembershipRole.WORKER,
      isActive: true,
    },
  });
  if (!workerRole) throw new Error('worker role missing');
  await roleVersion.assignRoleToMembership(seed.orgId, mem.id, workerRole.id, seed.actorId);
  mem = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: mem.id } });
  return { ...seed, mem, workerRoleId: workerRole.id, req: { ...defaultMaAuditReq, trustedInternalExecution: true as const } };
}

export async function findOrgRole(
  prisma: PrismaClient,
  orgId: string,
  membershipRole: MembershipRole,
) {
  return prisma.organizationRole.findFirst({
    where: { organizationId: orgId, membershipRole, isActive: true },
  });
}

export { USR_P3B1_PG_OPT_IN, createUsrP3b1SessionEvidenceStack };