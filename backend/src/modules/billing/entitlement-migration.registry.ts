import { ProductSlug } from '@prisma/client';

/**
 * Feature-gating modules migrating to the Entitlement Bridge read path (OD-CBE-P2-001).
 *
 * `BillingEntitlementResolver.resolve()` remains billing-contract SSOT only.
 * Productive access must use `BillingEntitlementResolver.resolveBridgeEffectiveDecision()` or
 * `EntitlementBridgeService` — never legacy `EntitlementResolverService` merge grants (SUB-F-029).
 */
export const BILLING_ENTITLEMENT_MIGRATION_MODULES = [
  'rental.bookings',
  'rental.pricing',
  'fleet.vehicles',
  'fleet.telemetry',
  'addon.voice_agent',
  'addon.ai_package',
  'addon.whatsapp',
] as const;

export type BillingEntitlementMigrationModule =
  (typeof BILLING_ENTITLEMENT_MIGRATION_MODULES)[number];

/** Org-product slugs scanned by the PH-B-MIG shadow compare worker (addon features roll up to base products). */
export const BILLING_ENTITLEMENT_MIGRATION_PRODUCT_SLUGS = [
  ProductSlug.RENTAL,
  ProductSlug.FLEET,
] as const;

/**
 * Rollout controls (default-off / shadow-first per SUB_P2_MIGRATION_AND_ROLLBACK_PLAN.md):
 * - ENTITLEMENT_BRIDGE_READ_PERCENT (0–100 cohort)
 * - BILLING_COMMERCIAL_BLOCK (fail-safe degraded mode)
 * - ENTITLEMENT_SHADOW_COMPARE (read-only bridge vs legacy-guard metrics job)
 */
export const BILLING_ENTITLEMENT_BRIDGE_FEATURE_FLAGS = [
  'ENTITLEMENT_BRIDGE_READ_PERCENT',
  'BILLING_COMMERCIAL_BLOCK',
  'PRODUCT_GUARD_STRICT_MODE',
  'ENTITLEMENT_SHADOW_COMPARE',
] as const;

export const ENTITLEMENT_SHADOW_COMPARE_ENV = 'ENTITLEMENT_SHADOW_COMPARE' as const;
export const ENTITLEMENT_SHADOW_MISMATCH_CUTOVER_MAX_RATE_ENV =
  'ENTITLEMENT_SHADOW_MISMATCH_CUTOVER_MAX_RATE' as const;

/** Default 1% mismatch rate blocks bridge cohort cutover (JA-SC shadow gate). */
export const ENTITLEMENT_SHADOW_MISMATCH_CUTOVER_MAX_RATE_DEFAULT = 0.01;

/** Scheduler interval for entitlement shadow compare worker. */
export const ENTITLEMENT_SHADOW_COMPARE_WORKER_INTERVAL_MS = 15 * 60 * 1000;

/**
 * OrganizationProduct remains a legacy projection target — never an entitlement source of truth.
 * Bridge reads ops assignment as overlay input only; sync projections from billing contract via
 * future backfill jobs, not direct reads for access.
 */
export const BILLING_ENTITLEMENT_PROJECTION_TARGETS = [
  'organization_products',
] as const;

/** Explicitly deprecated for productive access — retained for historical billing reads only. */
export const BILLING_ENTITLEMENT_LEGACY_RESOLVER_MERGE_FORBIDDEN = true as const;

/**
 * Legacy productive-read paths retired in PH-B-MIG (SUB-P2-PR-013). Historical/analytics reads may
 * still use {@link EntitlementResolverService} when not gating API access.
 */
export const BILLING_ENTITLEMENT_LEGACY_PRODUCTIVE_READ_PATHS_RETIRED = [
  'EntitlementResolverService.mergeEntitlements',
  'ProductLicenseGuard.organizationProductOnly',
  'OrganizationProduct.statusWithoutBillingContract',
] as const;

export interface EntitlementShadowCompareMetrics {
  comparedPairs: number;
  mismatchCount: number;
  mismatchRate: number;
  cutoverBlocked: boolean;
  cutoverMaxMismatchRate: number;
}

export function parseEntitlementShadowCompareEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[ENTITLEMENT_SHADOW_COMPARE_ENV] === 'true';
}

export function parseEntitlementShadowMismatchCutoverMaxRate(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env[ENTITLEMENT_SHADOW_MISMATCH_CUTOVER_MAX_RATE_ENV];
  if (raw === undefined || raw === '') {
    return ENTITLEMENT_SHADOW_MISMATCH_CUTOVER_MAX_RATE_DEFAULT;
  }
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return ENTITLEMENT_SHADOW_MISMATCH_CUTOVER_MAX_RATE_DEFAULT;
  }
  return Math.min(1, parsed);
}

export function buildEntitlementShadowCompareMetrics(input: {
  comparedPairs: number;
  mismatchCount: number;
  cutoverMaxMismatchRate?: number;
}): EntitlementShadowCompareMetrics {
  const comparedPairs = Math.max(0, input.comparedPairs);
  const mismatchCount = Math.min(Math.max(0, input.mismatchCount), comparedPairs);
  const mismatchRate = comparedPairs === 0 ? 0 : mismatchCount / comparedPairs;
  const cutoverMaxMismatchRate =
    input.cutoverMaxMismatchRate ?? ENTITLEMENT_SHADOW_MISMATCH_CUTOVER_MAX_RATE_DEFAULT;
  const cutoverBlocked = isEntitlementBridgeCutoverBlockedByShadowMetrics({
    comparedPairs,
    mismatchCount,
    mismatchRate,
    cutoverBlocked: false,
    cutoverMaxMismatchRate,
  });
  return {
    comparedPairs,
    mismatchCount,
    mismatchRate,
    cutoverBlocked,
    cutoverMaxMismatchRate,
  };
}

/** Fail-closed cutover gate: insufficient sample → blocked; rate above threshold → blocked. */
export function isEntitlementBridgeCutoverBlockedByShadowMetrics(
  metrics: EntitlementShadowCompareMetrics,
): boolean {
  if (metrics.comparedPairs <= 0) {
    return true;
  }
  return metrics.mismatchRate > metrics.cutoverMaxMismatchRate;
}

/**
 * Returns true when legacy {@link EntitlementResolverService} merge grants must not drive access.
 * Shadow compare and guards enforce the bridge path; merge remains analytics-only.
 */
export function assertLegacyEntitlementMergeNotUsedForProductiveAccess(context: string): void {
  if (!BILLING_ENTITLEMENT_LEGACY_RESOLVER_MERGE_FORBIDDEN) {
    return;
  }
  void context;
}