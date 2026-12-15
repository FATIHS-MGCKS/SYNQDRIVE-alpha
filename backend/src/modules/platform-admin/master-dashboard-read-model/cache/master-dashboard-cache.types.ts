import type { MasterDashboardV2SectionKey, MasterDashboardV2SectionSlot } from '../master-dashboard-read-model.types';

/** OD-MD-CACHE-POLICY §1 — never cache under orgId alone for Master Admin platform scope. */
export type MasterDashboardFinancialDelegateScope = 'MASTER_ADMIN_FULL' | 'BILLING_READONLY';

export interface MasterDashboardCacheIdentity {
  sub: string;
  platformRole: string;
  sessionVersion: number;
  tokenFamily: string;
  permissionFingerprint: string;
  financialDelegateScope?: MasterDashboardFinancialDelegateScope;
}

export interface MasterDashboardCacheParamInput {
  timezone?: string;
  window?: string;
}

export interface MasterDashboardCachedSectionRecord {
  slot: MasterDashboardV2SectionSlot;
  storedAtMs: number;
}

export type MasterDashboardCacheableSectionKey = Extract<
  MasterDashboardV2SectionKey,
  | 'operational'
  | 'executive'
  | 'organizations'
  | 'identities'
  | 'fleet'
  | 'billing_snapshot'
  | 'technical'
  | 'action_center'
  | 'processing'
  | 'resilience'
>;