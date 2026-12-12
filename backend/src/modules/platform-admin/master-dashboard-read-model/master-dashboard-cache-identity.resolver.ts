import { createHash } from 'node:crypto';
import type { ValidatedRequestUser } from '@shared/auth/user-access-authority.types';
import type { MasterDashboardCacheIdentity } from './cache/master-dashboard-cache.types';

export function buildMasterDashboardPermissionFingerprint(platformPermissions: string[]): string {
  const sorted = [...platformPermissions].sort();
  return createHash('sha256').update(JSON.stringify(sorted)).digest('hex').slice(0, 32);
}

/** OD-MD-CACHE-POLICY — bind read-model Redis cache to validated JWT principal. */
export function resolveMasterDashboardCacheIdentityFromRequestUser(
  user: ValidatedRequestUser,
): MasterDashboardCacheIdentity {
  const tokenFamily = user.tokenFamily;
  if (!tokenFamily) {
    throw new Error('Master Dashboard cache identity requires tokenFamily');
  }
  return {
    sub: user.id,
    platformRole: user.platformRole,
    sessionVersion: user.sessionVersion,
    tokenFamily,
    permissionFingerprint: buildMasterDashboardPermissionFingerprint(user.platformPermissions),
    financialDelegateScope: 'MASTER_ADMIN_FULL',
  };
}