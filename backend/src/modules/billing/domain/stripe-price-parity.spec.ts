import { BillingTierMode } from '@prisma/client';
import {
  assertExternalCatalogSyncChargeSupported,
  assertStripeTieredPriceMatchesLocal,
  assertTiersReadyForStripeParity,
  buildStripeTiersFromLocalSchedule,
  collectParityBoundaryQuantities,
  runBaseTierParityAtBoundaries,
  StripePriceParityErrorCode,
} from './stripe-price-parity';

const threeTierVolume = [
  { minVehicles: 1, maxVehicles: 5, unitPriceCents: 1000, sortOrder: 0 },
  { minVehicles: 6, maxVehicles: 20, unitPriceCents: 800, sortOrder: 1 },
  { minVehicles: 21, maxVehicles: null, unitPriceCents: 600, sortOrder: 2 },
];

describe('stripe-price-parity domain', () => {
  it('builds contiguous Stripe tier up_to values', () => {
    expect(buildStripeTiersFromLocalSchedule(threeTierVolume)).toEqual([
      { up_to: 5, unit_amount: 1000 },
      { up_to: 20, unit_amount: 800 },
      { up_to: 'inf', unit_amount: 600 },
    ]);
  });

  it('collects boundary quantities including zero and open-ended', () => {
    const quantities = collectParityBoundaryQuantities(threeTierVolume);
    expect(quantities).toContain(0);
    expect(quantities).toContain(5);
    expect(quantities).toContain(6);
    expect(quantities).toContain(20);
    expect(quantities).toContain(21);
  });

  it('passes base parity harness for VOLUME and GRADUATED', () => {
    runBaseTierParityAtBoundaries({ tiers: threeTierVolume, tierMode: BillingTierMode.VOLUME });
    runBaseTierParityAtBoundaries({
      tiers: threeTierVolume,
      tierMode: BillingTierMode.GRADUATED,
    });
  });

  it('rejects null tier unit prices before external sync', () => {
    expect(() =>
      assertTiersReadyForStripeParity([
        { minVehicles: 1, maxVehicles: null, unitPriceCents: null, sortOrder: 0 },
      ]),
    ).toThrow(expect.objectContaining({ code: StripePriceParityErrorCode.PARITY_NULL_TIER_PRICE }));
  });

  it('rejects unsupported charge representations', () => {
    expect(() =>
      assertExternalCatalogSyncChargeSupported({ hasOrganizationOverride: true }),
    ).toThrow(expect.objectContaining({ code: StripePriceParityErrorCode.PARITY_NOT_SUPPORTED }));
  });

  it('asserts retrieved tiered Stripe price structure', () => {
    assertStripeTieredPriceMatchesLocal({
      stripePrice: {
        id: 'price_1',
        active: true,
        currency: 'eur',
        product: 'prod_1',
        billing_scheme: 'tiered',
        tiers_mode: 'volume',
        tiers: buildStripeTiersFromLocalSchedule(threeTierVolume),
        recurring: { interval: 'month' },
      },
      expected: {
        tiers: threeTierVolume,
        tierMode: BillingTierMode.VOLUME,
        currency: 'EUR',
        interval: 'month',
        productId: 'prod_1',
      },
    });
  });
});