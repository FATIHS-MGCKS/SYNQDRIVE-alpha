import { randomUUID } from 'node:crypto';
import {
  BusinessType,
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  PrismaClient,
  UserPlatformRole,
  UserStatus,
} from '@prisma/client';
import { MasterSecurityMembershipService } from '../master-security-membership.service';
import * as jwt from 'jsonwebtoken';
import { createUsrP3a3IdentityPgStack } from '@modules/users/testing/usr-p3a3-identity-pg-stack.helper';
import { createUsrP2PgIamStack } from '@modules/users/testing/usr-p2-pg-iam-stack.helper';
import { OrganizationRoleService } from '@modules/users/organization-role.service';
import { OrganizationRoleVersionService } from '@modules/users/organization-role-version.service';

export const USR_P3B1_PG_OPT_IN = 'USR_P3B1_CENTRAL_MEMBERSHIP_PG';

export function assertUsrP3b1DisposableDb(): void {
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

export const USR_P3B1_JWT_SECRET = 'usr-p3b1-session-evidence-secret';

export function createUsrP3b1MembershipStack(prisma: PrismaClient) {
  const stack = createUsrP3a3IdentityPgStack(prisma);
  const roleService = new OrganizationRoleService(
    prisma as never,
    stack.userAudit,
    new OrganizationRoleVersionService(prisma as never),
  );
  const membershipOps = new MasterSecurityMembershipService(
    prisma as never,
    stack.lifecycle,
    stack.inviteService,
    roleService,
    stack.auditDelivery,
    stack.iamAudit,
  );
  return { stack, membershipOps, roleService };
}

export function createUsrP3b1SessionEvidenceStack(prisma: PrismaClient) {
  const base = createUsrP3b1MembershipStack(prisma);
  const p2 = createUsrP2PgIamStack(prisma, USR_P3B1_JWT_SECRET);
  return { ...base, p2 };
}

export async function issueOrgBoundSession(
  refresh: ReturnType<typeof createUsrP2PgIamStack>['refresh'],
  input: {
    userId: string;
    email: string;
    organizationId: string;
    membershipId: string;
    membershipVersion: number;
    role?: string;
  },
) {
  return refresh.issueTokenPair(
    {
      id: input.userId,
      email: input.email,
      platformRole: UserPlatformRole.USER,
      sessionVersion: 0,
      securityVersion: 0,
    },
    {
      organizationId: input.organizationId,
      membershipId: input.membershipId,
      role: input.role ?? 'WORKER',
      membershipVersion: input.membershipVersion,
    },
  );
}

export function decodeAccessToken(accessToken: string) {
  return jwt.verify(accessToken, USR_P3B1_JWT_SECRET) as jwt.JwtPayload;
}

export const defaultMaAuditReq = {
  user: { id: 'actor', platformRole: 'MASTER_ADMIN', platformPermissions: [] as string[] },
  method: 'POST',
  ip: '127.0.0.1',
  headers: { 'user-agent': 'jest' },
};

/** In-process PG harnesses without HTTP session binding (not for family/security fence tests). */
export const trustedInternalMaAuditReq = {
  ...defaultMaAuditReq,
  trustedInternalExecution: true as const,
};

export function admittedMaAuditReq(
  actorId: string,
  versions: { securityVersion?: number; sessionVersion?: number; tokenFamily?: string } = {},
) {
  return {
    method: 'POST' as const,
    ip: '127.0.0.1',
    headers: { 'user-agent': 'jest' },
    user: {
      id: actorId,
      platformRole: 'MASTER_ADMIN',
      platformPermissions: [] as string[],
      ...versions,
    },
  };
}

/** Issues an unscoped MASTER_ADMIN refresh family for privileged mutation admission tests. */
export async function seedMaActorRefreshFamily(
  refresh: ReturnType<typeof createUsrP2PgIamStack>['refresh'],
  actor: { id: string; email: string; securityVersion?: number; sessionVersion?: number },
): Promise<{ tokenFamily: string; accessToken: string }> {
  const pair = await refresh.issueTokenPair(
    {
      id: actor.id,
      email: actor.email,
      platformRole: UserPlatformRole.MASTER_ADMIN,
      sessionVersion: actor.sessionVersion ?? 0,
      securityVersion: actor.securityVersion ?? 0,
    },
    null,
  );
  const decoded = decodeAccessToken(pair.accessToken);
  const tokenFamily = String(decoded.tokenFamily ?? '');
  if (!tokenFamily) throw new Error('expected tokenFamily on MA session');
  return { tokenFamily, accessToken: pair.accessToken };
}

export async function seedOrgUser(
  prisma: PrismaClient,
  opts?: {
    orgStatus?: OrganizationStatus;
    userStatus?: UserStatus;
    targetPlatformRole?: UserPlatformRole;
  },
) {
  const orgId = randomUUID();
  const actorId = randomUUID();
  const targetId = randomUUID();
  await prisma.organization.create({
    data: {
      id: orgId,
      companyName: `P3B1 ${orgId.slice(0, 8)}`,
      businessType: BusinessType.RENTAL,
      status: opts?.orgStatus ?? OrganizationStatus.ACTIVE,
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
        id: targetId,
        email: `target-${targetId.slice(0, 8)}@example.test`,
        platformRole: opts?.targetPlatformRole ?? UserPlatformRole.USER,
        status: opts?.userStatus ?? UserStatus.ACTIVE,
      },
    ],
  });
  const actorEmail = `ma-${actorId.slice(0, 8)}@example.test`;
  return { orgId, actorId, targetId, actorEmail };
}

export async function seedActiveMembership(
  prisma: PrismaClient,
  orgId: string,
  userId: string,
  role: MembershipRole = MembershipRole.WORKER,
  status: MembershipStatus = MembershipStatus.ACTIVE,
) {
  return prisma.organizationMembership.create({
    data: { userId, organizationId: orgId, role, status },
  });
}