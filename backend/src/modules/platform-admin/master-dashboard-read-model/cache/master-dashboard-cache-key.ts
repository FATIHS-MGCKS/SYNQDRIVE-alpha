import { createHash } from 'node:crypto';
import type { MasterDashboardCacheIdentity, MasterDashboardCacheParamInput } from './master-dashboard-cache.types';
import type { MasterDashboardCacheableSectionKey } from './master-dashboard-cache.types';

/** CACHE_SECURITY_CONTRACT §1 — bump invalidates all prior keys after contract change. */
export const MASTER_DASHBOARD_CACHE_NAMESPACE_VERSION = 2 as const;

const KEY_PREFIX = `md:v2:${MASTER_DASHBOARD_CACHE_NAMESPACE_VERSION}`;

export function buildMasterDashboardIdentityFingerprint(identity: MasterDashboardCacheIdentity): string {
  const payload = JSON.stringify({
    sub: identity.sub,
    platformRole: identity.platformRole,
    sessionVersion: identity.sessionVersion,
    tokenFamily: identity.tokenFamily,
    permissionFingerprint: identity.permissionFingerprint,
    financialDelegateScope: identity.financialDelegateScope ?? null,
  });
  return createHash('sha256').update(payload).digest('hex');
}

export function buildMasterDashboardParamHash(params: MasterDashboardCacheParamInput = {}): string {
  const payload = JSON.stringify({
    timezone: params.timezone ?? null,
    window: params.window ?? null,
  });
  return createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

export function buildMasterDashboardCacheKey(
  section: MasterDashboardCacheableSectionKey,
  identity: MasterDashboardCacheIdentity,
  paramHash: string,
): string {
  const fingerprint = buildMasterDashboardIdentityFingerprint(identity);
  return `${KEY_PREFIX}:${section}:${fingerprint}:${paramHash}`;
}

export function buildMasterDashboardGenerationKey(section: MasterDashboardCacheableSectionKey): string {
  return `md:v2:gen:${section}`;
}

export function buildMasterDashboardFingerprintKeyPattern(
  section: MasterDashboardCacheableSectionKey,
  identity: MasterDashboardCacheIdentity,
): string {
  const fingerprint = buildMasterDashboardIdentityFingerprint(identity);
  return `${KEY_PREFIX}:${section}:${fingerprint}:*`;
}