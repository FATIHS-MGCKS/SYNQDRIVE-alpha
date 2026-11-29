import { getStoredUser, isMasterAdmin, type AuthUser } from '../../lib/auth';
import { getAuthSessionEpoch } from '../../lib/auth-session-refresh';

export interface OperationalDashboardIdentity {
  generation: number;
  principalId: string;
  platformRole: string;
  organizationId: string | null;
  membershipRole: string | null;
  permissionsKey: string;
  masterAdminAuthorized: boolean;
}

function permissionsKey(
  permissions: AuthUser['permissions'],
): string {
  if (!permissions) return '';
  return Object.keys(permissions)
    .sort()
    .map((key) => {
      const entry = permissions[key];
      return `${key}:${entry.read ? 1 : 0}:${entry.write ? 1 : 0}:${entry.manage ? 1 : 0}`;
    })
    .join('|');
}

export function readOperationalDashboardIdentity(): OperationalDashboardIdentity | null {
  const user = getStoredUser();
  if (!user) return null;
  return buildOperationalDashboardIdentity(user);
}

export function buildOperationalDashboardIdentity(user: AuthUser): OperationalDashboardIdentity {
  return {
    generation: getAuthSessionEpoch(),
    principalId: user.id,
    platformRole: user.platformRole,
    organizationId: user.organizationId,
    membershipRole: user.membershipRole,
    permissionsKey: permissionsKey(user.permissions),
    masterAdminAuthorized: isMasterAdmin(),
  };
}

export function operationalIdentityKey(identity: OperationalDashboardIdentity): string {
  return [
    identity.generation,
    identity.principalId,
    identity.platformRole,
    identity.organizationId ?? '',
    identity.membershipRole ?? '',
    identity.permissionsKey,
    identity.masterAdminAuthorized ? '1' : '0',
  ].join(':');
}

export function canAccessOperationalDashboardCache(identity: OperationalDashboardIdentity | null): boolean {
  return identity?.masterAdminAuthorized === true;
}