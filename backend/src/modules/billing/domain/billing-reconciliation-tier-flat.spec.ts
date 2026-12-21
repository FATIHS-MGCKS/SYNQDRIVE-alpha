import {
  BillingSubscriptionItemStatus,
  BillingStripeMode,
  BillingStatus,
  BillingReconciliationDriftType,
} from '@prisma/client';
import {
  buildTierFlatReconciliationAcceptableStripePriceIds,
  detectBillingReconciliationDrift,
  isBillingReconciliationStripePriceMatch,
} from './billing-reconciliation';

describe('billing reconciliation tier→flat (ACC-F017-TIER-FLAT)', () => {
  const baseInput = {
    runtimeStripeMode: BillingStripeMode.TEST,
    subscription: {
      id: 'sub-1',
      organizationId: 'org-1',
      status: BillingStatus.ACTIVE,
      stripeSubscriptionId: 'sub_stripe_1',
      stripeCustomerId: 'cus_1',
      stripeMode: BillingStripeMode.TEST,
      billingAnchorDay: 15,
    },
    items: [
      {
        id: 'item-1',
        status: BillingSubscriptionItemStatus.ACTIVE,
        quantity: 3,
        priceVersionId: 'pv-tiered',
        stripeSubscriptionItemId: 'si_1',
        stripeMode: BillingStripeMode.TEST,
        validTo: null,
        expectedStripePriceId: 'price_tiered_catalog',
        acceptableStripePriceIds: ['price_legacy_flat'],
      },
    ],
    discounts: [],
    invoices: [],
    payments: [],
    paymentMethods: [],
    stripeSubscription: {
      id: 'sub_stripe_1',
      status: 'active',
      livemode: false,
      billingCycleAnchorDay: 15,
      items: [
        {
          id: 'si_1',
          priceId: 'price_legacy_flat',
          quantity: 3,
          localItemId: 'item-1',
        },
      ],
      couponIds: [],
      metadataOrganizationId: 'org-1',
      metadataSubscriptionId: 'sub-1',
    },
    stripeInvoices: [],
    stripeCustomer: null,
  };

  it('buildTierFlatReconciliationAcceptableStripePriceIds includes legacy flat for multi-tier schedules', () => {
    expect(
      buildTierFlatReconciliationAcceptableStripePriceIds({
        localTierCount: 4,
        catalogStripePriceId: 'price_tiered_catalog',
        legacyPriceBookStripePriceId: 'price_legacy_flat',
      }),
    ).toEqual(['price_legacy_flat']);
    expect(
      buildTierFlatReconciliationAcceptableStripePriceIds({
        localTierCount: 1,
        catalogStripePriceId: 'price_a',
        legacyPriceBookStripePriceId: 'price_b',
      }),
    ).toEqual([]);
  });

  it('isBillingReconciliationStripePriceMatch accepts tier-flat alternates', () => {
    expect(
      isBillingReconciliationStripePriceMatch({
        expectedStripePriceId: 'price_tiered_catalog',
        actualStripePriceId: 'price_legacy_flat',
        acceptableStripePriceIds: ['price_legacy_flat'],
      }),
    ).toBe(true);
  });

  it('detectBillingReconciliationDrift does not emit WRONG_PRICE_ID for P1R tier→flat parity', () => {
    const findings = detectBillingReconciliationDrift(baseInput);
    expect(findings.find((f) => f.driftType === BillingReconciliationDriftType.WRONG_PRICE_ID)).toBe(
      undefined,
    );
  });

  it('still detects WRONG_PRICE_ID when stripe price matches neither catalog nor alternates', () => {
    const findings = detectBillingReconciliationDrift({
      ...baseInput,
      stripeSubscription: {
        ...baseInput.stripeSubscription!,
        items: [{ ...baseInput.stripeSubscription!.items[0], priceId: 'price_unknown' }],
      },
    });
    expect(findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          driftType: BillingReconciliationDriftType.WRONG_PRICE_ID,
          stripeValue: 'price_unknown',
        }),
      ]),
    );
  });
});