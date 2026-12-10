import { BillingTierMode } from '@prisma/client';
import {
  assertLocalMatchesStripeMockSubtotal,
  collectParityBoundaryQuantities,
  hashStripeTierFingerprint,
  runBaseTierParityAtBoundaries,
} from './domain/stripe-price-parity';
import { TierScheduleTier } from './domain/tier-pricing-calculator';

export interface StripePriceParityPreviewHarnessInput {
  tiers: TierScheduleTier[];
  tierMode: BillingTierMode;
  currency: string;
  interval: 'month' | 'year';
}

export interface StripePriceParityPreviewHarnessResult {
  fingerprint: string;
  boundaryQuantities: number[];
  samples: { quantity: number; subtotalCents: number | null }[];
  verifiedAt: string;
}

/**
 * CI/sandbox harness: compares local tier resolution to mock Stripe preview at every boundary.
 * No live Stripe network calls.
 */
export function runStripePriceParityPreviewHarness(
  input: StripePriceParityPreviewHarnessInput,
): StripePriceParityPreviewHarnessResult {
  const tiers = input.tiers;
  const boundaryQuantities = collectParityBoundaryQuantities(tiers);

  for (const quantity of boundaryQuantities) {
    if (quantity > 0) {
      assertLocalMatchesStripeMockSubtotal({
        tiers,
        tiersMode: input.tierMode,
        quantity,
      });
    }
  }

  return {
    fingerprint: hashStripeTierFingerprint({
      tiers,
      tiersMode: input.tierMode,
      currency: input.currency,
      interval: input.interval,
    }),
    boundaryQuantities,
    samples: runBaseTierParityAtBoundaries({ tiers, tierMode: input.tierMode }),
    verifiedAt: new Date().toISOString(),
  };
}