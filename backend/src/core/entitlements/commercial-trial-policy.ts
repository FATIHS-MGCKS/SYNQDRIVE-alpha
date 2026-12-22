import { OrgProductStatus } from '@prisma/client';
import {
  BillingEntitlementAccessStatus,
  type BillingEntitlementSnapshot,
} from '@modules/billing/domain/billing-entitlements';
import { BillingProductKind } from '@modules/billing/domain/billing-domain.types';
import { mapProductSlugToBillingProductKind } from '@modules/billing/domain/mappers/billing-legacy.mappers';
import type { ProductSlug } from '@prisma/client';

/**
 * OD-CBE-P2-001 / OD-CBE-P2-002 — canonical commercial trial semantics shared by
 * billing entitlement resolver, Entitlement Bridge, and core.entitlements.v1 guards.
 *
 * Billing contract TRIALING grants limited commercial access (UI / prepared assign) but not
 * productive Rental/Fleet API access (OrganizationProduct ACTIVE + paid contract alignment).
 */

export function isBillingCommercialTrialExpired(
  trialEndAt: Date | null | undefined,
  asOf: Date,
): boolean {
  if (!trialEndAt) {
    return false;
  }
  return trialEndAt.getTime() < asOf.getTime();
}

export function isBillingCommercialTrialPeriod(input: {
  accessStatus: BillingEntitlementAccessStatus;
  trialEndAt: Date | null | undefined;
  asOf: Date;
}): boolean {
  if (input.accessStatus !== BillingEntitlementAccessStatus.TRIALING) {
    return false;
  }
  return !isBillingCommercialTrialExpired(input.trialEndAt, input.asOf);
}

/**
 * Productive commercial access (Bridge + strict ProductLicenseGuard parity).
 * Excludes clock-valid TRIALING — does not auto-convert to paid without explicit lifecycle transition.
 */
export function billingAccessGrantsProductiveCommercialEntitlement(
  accessStatus: BillingEntitlementAccessStatus,
  input: { trialEndAt: Date | null | undefined; asOf: Date },
): boolean {
  if (isBillingCommercialTrialPeriod({
    accessStatus,
    trialEndAt: input.trialEndAt,
    asOf: input.asOf,
  })) {
    return false;
  }

  if (
    accessStatus === BillingEntitlementAccessStatus.TRIALING &&
    isBillingCommercialTrialExpired(input.trialEndAt, input.asOf)
  ) {
    return false;
  }

  switch (accessStatus) {
    case BillingEntitlementAccessStatus.ACTIVE:
    case BillingEntitlementAccessStatus.GRACE_PERIOD:
    case BillingEntitlementAccessStatus.SCHEDULED_CANCEL:
      return true;
    case BillingEntitlementAccessStatus.TRIALING:
    case BillingEntitlementAccessStatus.PAUSED:
    case BillingEntitlementAccessStatus.INACTIVE:
      return false;
    default: {
      const _exhaustive: never = accessStatus;
      return _exhaustive;
    }
  }
}

/**
 * OD-CBE-P2-002 conditional activation: map billing snapshot → OrganizationProduct assign target.
 */
export function resolveOrganizationProductStatusFromBillingSnapshot(input: {
  snapshot: Pick<
    BillingEntitlementSnapshot,
    'active' | 'status' | 'baseProduct' | 'trialEndsAt' | 'grantsProductiveCommercialAccess'
  >;
  productSlug: ProductSlug | string;
}): OrgProductStatus {
  if (!input.snapshot.active) {
    return OrgProductStatus.TRIAL;
  }

  if (
    input.snapshot.status === BillingEntitlementAccessStatus.TRIALING ||
    !input.snapshot.grantsProductiveCommercialAccess
  ) {
    return OrgProductStatus.TRIAL;
  }

  const requiredKind = mapProductSlugToBillingProductKind(input.productSlug);
  if (
    input.snapshot.baseProduct != null &&
    input.snapshot.baseProduct !== requiredKind &&
    requiredKind !== BillingProductKind.ADDON
  ) {
    return OrgProductStatus.TRIAL;
  }

  return OrgProductStatus.ACTIVE;
}