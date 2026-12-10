/**
 * P5-PR2 acceptance contract (mock Stripe only): STRIPE-BASE-PARITY, STRIPE-NULL-ZERO, STRIPE-UNSUPPORTED.
 */
import { BillingTierMode } from '@prisma/client';
import { runStripePriceParityPreviewHarness } from './stripe-price-parity-preview.harness';
import {
  assertExternalCatalogSyncChargeSupported,
  assertTiersReadyForStripeParity,
  StripePriceParityErrorCode,
} from './domain/stripe-price-parity';

const sampleSchedule = [
  { minVehicles: 1, maxVehicles: 3, unitPriceCents: 1200, sortOrder: 0 },
  { minVehicles: 4, maxVehicles: null, unitPriceCents: 900, sortOrder: 1 },
];

describe('pricebook P5-PR2 stripe parity contract', () => {
  it('STRIPE-BASE-PARITY: preview harness at every tier boundary (volume + graduated)', () => {
    for (const tierMode of [BillingTierMode.VOLUME, BillingTierMode.GRADUATED] as const) {
      const result = runStripePriceParityPreviewHarness({
        tiers: sampleSchedule,
        tierMode,
        currency: 'EUR',
        interval: 'month',
      });
      expect(result.boundaryQuantities.length).toBeGreaterThan(4);
      expect(result.fingerprint).toMatch(/^[a-f0-9]{64}$/);
      expect(result.samples.find((row) => row.quantity === 3)?.subtotalCents).toBe(3600);
    }
  });

  it('STRIPE-NULL-ZERO: null tier price fails closed; quantity zero is non-billable', () => {
    expect(() =>
      assertTiersReadyForStripeParity([
        { minVehicles: 1, maxVehicles: null, unitPriceCents: null, sortOrder: 0 },
      ]),
    ).toThrow(expect.objectContaining({ code: StripePriceParityErrorCode.PARITY_NULL_TIER_PRICE }));

    const harness = runStripePriceParityPreviewHarness({
      tiers: sampleSchedule,
      tierMode: BillingTierMode.VOLUME,
      currency: 'EUR',
      interval: 'month',
    });
    expect(harness.samples.find((row) => row.quantity === 0)?.subtotalCents).toBe(0);
  });

  it('STRIPE-UNSUPPORTED: override and unmapped discount blocked before provider mutation', () => {
    expect(() =>
      assertExternalCatalogSyncChargeSupported({
        hasLocalDiscountWithoutProviderMapping: true,
      }),
    ).toThrow(expect.objectContaining({ code: StripePriceParityErrorCode.PARITY_NOT_SUPPORTED }));

    expect(() =>
      assertExternalCatalogSyncChargeSupported({ hasMultiCurrencyLines: true }),
    ).toThrow(expect.objectContaining({ code: StripePriceParityErrorCode.PARITY_NOT_SUPPORTED }));
  });
});