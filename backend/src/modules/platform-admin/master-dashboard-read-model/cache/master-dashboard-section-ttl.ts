import type { MasterDashboardCacheableSectionKey } from './master-dashboard-cache.types';

/**
 * Owner-approved target maxStale (CACHE_SECURITY §7 / OD-MD-CACHE-POLICY).
 * Redis TTL uses the same bound — does not override stricter operational signal TTL in payloads.
 */
export const MASTER_DASHBOARD_SECTION_MAX_STALE_MS: Record<MasterDashboardCacheableSectionKey, number> = {
  technical: 30_000,
  operational: 30_000,
  action_center: 30_000,
  processing: 30_000,
  resilience: 60_000,
  executive: 60_000,
  organizations: 60_000,
  identities: 60_000,
  fleet: 60_000,
  billing_snapshot: 60_000,
};

export function masterDashboardSectionCacheTtlSeconds(section: MasterDashboardCacheableSectionKey): number {
  const ms = MASTER_DASHBOARD_SECTION_MAX_STALE_MS[section];
  return Math.max(1, Math.ceil(ms / 1000));
}