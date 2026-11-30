import { PrismaClient } from '@prisma/client';
import { createUsrP2PgIamStack } from '@modules/users/testing/usr-p2-pg-iam-stack.helper';
import { MasterSecurityGlobalAccountLifecycleService } from '../master-security-global-account-lifecycle.service';
import {
  USR_P3B1_JWT_SECRET,
  createUsrP3b1MembershipStack,
  createUsrP3b1SessionEvidenceStack,
  seedActiveMembership,
  seedOrgUser,
  trustedInternalMaAuditReq,
  admittedMaAuditReq,
  seedMaActorRefreshFamily,
  decodeAccessToken,
  issueOrgBoundSession,
} from './usr-p3b1-pg.harness';

export const USR_P3B3_PG_OPT_IN = 'USR_P3B3_GLOBAL_ACCOUNT_PG';

export const GOVERNED_DEACTIVATE_REASON = 'Governed offboarding deactivation for PG evidence.';
export const GOVERNED_SUSPEND_REASON = 'Governed compliance suspension for PG evidence.';

export function assertUsrP3b3DisposableDb(): void {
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

export function createUsrP3b3Stack(prisma: PrismaClient) {
  const base = createUsrP3b1MembershipStack(prisma);
  const p2 = createUsrP2PgIamStack(prisma, USR_P3B1_JWT_SECRET);
  const globalAccountLifecycle = new MasterSecurityGlobalAccountLifecycleService(
    prisma as never,
    p2.sessionPolicy,
    base.stack.auditDelivery,
  );
  return {
    ...base,
    p2,
    globalAccountLifecycle,
    req: trustedInternalMaAuditReq,
  };
}

export function createUsrP3b3SessionEvidenceStack(prisma: PrismaClient) {
  const base = createUsrP3b3Stack(prisma);
  return { ...base };
}

export function globalAccountDeactivatePath(userId: string): string {
  return `/api/v1/admin/security/users/${userId}/deactivate`;
}

export function globalAccountSuspendPath(userId: string): string {
  return `/api/v1/admin/security/users/${userId}/suspend`;
}

export function globalAccountReactivatePath(userId: string): string {
  return `/api/v1/admin/security/users/${userId}/reactivate`;
}

export {
  seedOrgUser,
  seedActiveMembership,
  trustedInternalMaAuditReq,
  admittedMaAuditReq,
  seedMaActorRefreshFamily,
  decodeAccessToken,
  issueOrgBoundSession,
  createUsrP3b1SessionEvidenceStack,
};