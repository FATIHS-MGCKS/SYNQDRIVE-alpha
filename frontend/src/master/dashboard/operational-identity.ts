import { getStoredUser, isMasterAdmin, type AuthUser } from '../../lib/auth';
import { getAuthSessionEpoch } from '../../lib/auth-session-refresh';

export interface OperationalDashboardIdentity {
  generation: number;
  principalId: string;
  platformRole: string;
  organizationId: string | null;
  membershipRole: string | null;
  tokenFingerprint: string;
  masterAdminAuthorized: boolean;
}

function tokenFingerprint(): string {
  if (typeof localStorage === 'undefined') return '';
  const token = localStorage.getItem('synqdrive_token');
  if (!token) return '';
  return token.slice(0, 12);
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
    tokenFingerprint: tokenFingerprint(),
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
    identity.tokenFingerprint,
  ].join(':');
}

export function canAccessOperationalDashboardCache(identity: OperationalDashboardIdentity | null): boolean {
  return identity?.masterAdminAuthorized === true;
}