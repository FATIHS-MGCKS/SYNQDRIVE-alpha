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

/**
 * Rollout controls (default-off / shadow-first per SUB_P2_MIGRATION_AND_ROLLBACK_PLAN.md):
 * - ENTITLEMENT_BRIDGE_READ_PERCENT (0–100 cohort)
 * - BILLING_COMMERCIAL_BLOCK (fail-safe degraded mode)
 */
export const BILLING_ENTITLEMENT_BRIDGE_FEATURE_FLAGS = [
  'ENTITLEMENT_BRIDGE_READ_PERCENT',
  'BILLING_COMMERCIAL_BLOCK',
  'PRODUCT_GUARD_STRICT_MODE',
] as const;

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