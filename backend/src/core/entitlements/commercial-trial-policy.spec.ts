import { OrgProductStatus, ProductSlug } from '@prisma/client';
import {
  BillingEntitlementAccessStatus,
  BillingEntitlementSource,
} from '@modules/billing/domain/billing-entitlements';
import { BillingProductKind, SubscriptionStatus } from '@modules/billing/domain/billing-domain.types';
import {
  billingAccessGrantsProductiveCommercialEntitlement,
  isBillingCommercialTrialExpired,
  isBillingCommercialTrialPeriod,
  resolveOrganizationProductStatusFromBillingSnapshot,
} from './commercial-trial-policy';

const AS_OF = new Date('2026-07-15T12:00:00.000Z');
const TRIAL_END_FUTURE = new Date('2026-08-01T00:00:00.000Z');
const TRIAL_END_PAST = new Date('2026-07-01T00:00:00.000Z');

describe('commercial-trial-policy (SUB-P2-PR-014)', () => {
  it('detects trial clock expiry without implying paid activation', () => {
    expect(isBillingCommercialTrialExpired(TRIAL_END_PAST, AS_OF)).toBe(true);
    expect(isBillingCommercialTrialExpired(TRIAL_END_FUTURE, AS_OF)).toBe(false);
    expect(
      isBillingCommercialTrialPeriod({
        accessStatus: BillingEntitlementAccessStatus.TRIALING,
        trialEndAt: TRIAL_END_FUTURE,
        asOf: AS_OF,
      }),
    ).toBe(true);
    expect(
      isBillingCommercialTrialPeriod({
        accessStatus: BillingEntitlementAccessStatus.TRIALING,
        trialEndAt: TRIAL_END_PAST,
        asOf: AS_OF,
      }),
    ).toBe(false);
  });

  it('denies productive commercial entitlement during active trial', () => {
    expect(
      billingAccessGrantsProductiveCommercialEntitlement(BillingEntitlementAccessStatus.TRIALING, {
        trialEndAt: TRIAL_END_FUTURE,
        asOf: AS_OF,
      }),
    ).toBe(false);
    expect(
      billingAccessGrantsProductiveCommercialEntitlement(BillingEntitlementAccessStatus.ACTIVE, {
        trialEndAt: null,
        asOf: AS_OF,
      }),
    ).toBe(true);
    expect(
      billingAccessGrantsProductiveCommercialEntitlement(BillingEntitlementAccessStatus.TRIALING, {
        trialEndAt: TRIAL_END_PAST,
        asOf: AS_OF,
      }),
    ).toBe(false);
  });

  it('maps trialing billing contract to prepared TRIAL org product (not ACTIVE)', () => {
    const status = resolveOrganizationProductStatusFromBillingSnapshot({
      snapshot: {
        active: true,
        status: BillingEntitlementAccessStatus.TRIALING,
        baseProduct: BillingProductKind.RENTAL,
        trialEndsAt: TRIAL_END_FUTURE.toISOString(),
        grantsProductiveCommercialAccess: false,
      },
      productSlug: ProductSlug.RENTAL,
    });
    expect(status).toBe(OrgProductStatus.TRIAL);
  });

  it('maps paid active contract to ACTIVE org product when kinds align', () => {
    const status = resolveOrganizationProductStatusFromBillingSnapshot({
      snapshot: {
        active: true,
        status: BillingEntitlementAccessStatus.ACTIVE,
        baseProduct: BillingProductKind.RENTAL,
        trialEndsAt: null,
        grantsProductiveCommercialAccess: true,
      },
      productSlug: ProductSlug.RENTAL,
    });
    expect(status).toBe(OrgProductStatus.ACTIVE);
  });

  it('exposes trial fields consistently on snapshot-shaped fixtures', () => {
    expect(SubscriptionStatus.TRIALING).toBe('TRIALING');
    expect(BillingEntitlementSource.BILLING_CONTRACT).toBe('BILLING_CONTRACT');
  });
});