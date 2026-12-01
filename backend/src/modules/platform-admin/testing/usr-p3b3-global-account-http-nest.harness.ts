import type { PrismaClient } from '@prisma/client';
import {
  assertUsrP3a3HttpDisposableDb,
  createUsrP3a3IdentityHttpApp,
  issueMasterPrivilegedHttpSession,
  seedBillingOnlySession,
  seedMasterAdminWithTotp,
  seedOrgAdminSession,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
  type UsrP3a3HttpPgContext,
} from './usr-p3a3-identity-http-pg.harness';
import {
  globalAccountDeactivatePath,
  globalAccountReactivatePath,
  globalAccountSuspendPath,
  USR_P3B3_PG_OPT_IN,
} from './usr-p3b3-pg.harness';

export {
  assertUsrP3a3HttpDisposableDb,
  issueMasterPrivilegedHttpSession,
  seedBillingOnlySession,
  seedMasterAdminWithTotp,
  seedOrgAdminSession,
  USR_P3A3_HTTP_JWT_SECRET,
  USR_P3A3_HTTP_MFA_ENV,
  globalAccountDeactivatePath,
  globalAccountSuspendPath,
  globalAccountReactivatePath,
  USR_P3B3_PG_OPT_IN,
};

export type UsrP3b3GlobalAccountHttpContext = UsrP3a3HttpPgContext;

/** Nest HTTP app with SecurityGovernance global-account routes wired (P3B.3). */
export async function createUsrP3b3GlobalAccountHttpApp(
  prisma: PrismaClient,
): Promise<UsrP3b3GlobalAccountHttpContext> {
  return createUsrP3a3IdentityHttpApp(prisma);
}