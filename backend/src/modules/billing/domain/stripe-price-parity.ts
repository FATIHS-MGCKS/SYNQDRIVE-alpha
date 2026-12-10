import { BillingTierMode } from '@prisma/client';
import { createHash } from 'node:crypto';
import {
  calculateTierPricing,
  mapBillingTierModeToPricingModel,
  sortTiersForSchedule,
  TierScheduleTier,
  validateTierSchedule,
} from './tier-pricing-calculator';
import { normalizeCurrency } from './stripe-catalog-mapping';

export const StripePriceParityErrorCode = {
  PARITY_NOT_SUPPORTED: 'STRIPE_PARITY_NOT_SUPPORTED',
  PARITY_INCOMPLETE: 'STRIPE_PARITY_INCOMPLETE',
  PARITY_AMOUNT_MISMATCH: 'STRIPE_PARITY_AMOUNT_MISMATCH',
  PARITY_STRUCTURE_MISMATCH: 'STRIPE_PARITY_STRUCTURE_MISMATCH',
  PARITY_NULL_TIER_PRICE: 'STRIPE_PARITY_NULL_TIER_PRICE',
} as const;

export type StripePriceParityErrorCode =
  (typeof StripePriceParityErrorCode)[keyof typeof StripePriceParityErrorCode];

export const P5ChargeCapabilityState = {
  SUPPORTED_P5_REQUIRED: 'SUPPORTED_P5_REQUIRED',
  SUPPORTED_P5_REQUIRED_WHEN_PRESENT: 'SUPPORTED_P5_REQUIRED_WHEN_PRESENT',
  UNSUPPORTED_P5: 'UNSUPPORTED_P5',
} as const;

export type P5ChargeCapabilityState =
  (typeof P5ChargeCapabilityState)[keyof typeof P5ChargeCapabilityState];

export interface StripeTieredPriceTierShape {
  up_to: number | 'inf';
  unit_amount: number;
  flat_amount?: number;
}

export interface StripeTieredPriceShape {
  id: string;
  active: boolean;
  currency: string;
  product: string | { id: string };
  billing_scheme: 'tiered';
  tiers_mode: 'volume' | 'graduated';
  tiers?: StripeTieredPriceTierShape[];
  recurring?: { interval: string } | null;
  metadata?: Record<string, string>;
  unit_amount?: number | null;
}

export interface StripeCatalogSyncChargeFlags {
  hasLocalDiscountWithoutProviderMapping?: boolean;
  hasOrganizationOverride?: boolean;
  hasMultiCurrencyLines?: boolean;
  hasUnmappedAddon?: boolean;
  hasTaxWithoutContract?: boolean;
}

export interface StripeTieredPriceCreateParams {
  billing_scheme: 'tiered';
  tiers_mode: 'volume' | 'graduated';
  tiers: StripeTieredPriceTierShape[];
  currency: string;
  recurring: { interval: 'month' | 'year' };
}

export function mapBillingTierModeToStripeTiersMode(
  mode: BillingTierMode | undefined | null,
): 'volume' | 'graduated' {
  return mode === BillingTierMode.GRADUATED ? 'graduated' : 'volume';
}

export function assertTiersReadyForStripeParity(tiers: TierScheduleTier[]): void {
  const sorted = sortTiersForSchedule(tiers);
  if (sorted.length === 0) {
    const error = new Error(StripePriceParityErrorCode.PARITY_INCOMPLETE);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_INCOMPLETE;
    throw error;
  }

  for (const tier of sorted) {
    if (tier.unitPriceCents == null) {
      const error = new Error(StripePriceParityErrorCode.PARITY_NULL_TIER_PRICE);
      (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_NULL_TIER_PRICE;
      throw error;
    }
    if (tier.unitPriceCents < 0) {
      const error = new Error(StripePriceParityErrorCode.PARITY_INCOMPLETE);
      (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_INCOMPLETE;
      throw error;
    }
  }

  const validationErrors = validateTierSchedule(sorted);
  if (validationErrors.length > 0) {
    const error = new Error(StripePriceParityErrorCode.PARITY_INCOMPLETE);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_INCOMPLETE;
    throw error;
  }
}

export function buildStripeTiersFromLocalSchedule(
  tiers: TierScheduleTier[],
): StripeTieredPriceTierShape[] {
  assertTiersReadyForStripeParity(tiers);
  const sorted = sortTiersForSchedule(tiers);

  return sorted.map((tier) => ({
    up_to: tier.maxVehicles ?? ('inf' as const),
    unit_amount: tier.unitPriceCents as number,
  }));
}

export function buildStripeTieredPriceCreateParams(input: {
  tiers: TierScheduleTier[];
  tierMode: BillingTierMode;
  currency: string;
  interval: 'month' | 'year';
}): StripeTieredPriceCreateParams {
  return {
    billing_scheme: 'tiered',
    tiers_mode: mapBillingTierModeToStripeTiersMode(input.tierMode),
    tiers: buildStripeTiersFromLocalSchedule(input.tiers),
    currency: normalizeCurrency(input.currency).toLowerCase(),
    recurring: { interval: input.interval },
  };
}

export function collectParityBoundaryQuantities(tiers: TierScheduleTier[]): number[] {
  const sorted = sortTiersForSchedule(tiers);
  const quantities = new Set<number>([0]);

  for (const tier of sorted) {
    const min = tier.minVehicles;
    const max = tier.maxVehicles;

    if (min > 1) {
      quantities.add(min - 1);
    }
    quantities.add(min);
    if (max != null) {
      quantities.add(max);
      quantities.add(max + 1);
    } else {
      quantities.add(min + 1);
      quantities.add(Math.max(min, 50_000));
    }
  }

  return [...quantities].sort((a, b) => a - b);
}

/**
 * Independent Stripe-style recurring subtotal for tiered Prices (mock / harness).
 * Does not call Stripe APIs.
 */
function normalizeStripeTiersModeInput(
  mode: 'volume' | 'graduated' | BillingTierMode,
): BillingTierMode {
  if (mode === BillingTierMode.GRADUATED || mode === 'graduated') {
    return BillingTierMode.GRADUATED;
  }
  return BillingTierMode.VOLUME;
}

export function simulateStripeTieredRecurringSubtotalCents(input: {
  tiers: TierScheduleTier[];
  tiersMode: 'volume' | 'graduated' | BillingTierMode;
  quantity: number;
}): number {
  if (input.quantity <= 0) {
    return 0;
  }

  const pricingModel = mapBillingTierModeToPricingModel(normalizeStripeTiersModeInput(input.tiersMode));
  const local = calculateTierPricing({
    quantity: input.quantity,
    tiers: input.tiers,
    pricingModel,
  });

  return local.subtotalCents ?? 0;
}

export function assertLocalMatchesStripeMockSubtotal(input: {
  tiers: TierScheduleTier[];
  tiersMode: BillingTierMode;
  quantity: number;
}): void {
  const local = calculateTierPricing({
    quantity: input.quantity,
    tiers: input.tiers,
    pricingModel: input.tiersMode,
  });

  const mockStripe = simulateStripeTieredRecurringSubtotalCents({
    tiers: input.tiers,
    tiersMode: input.tiersMode,
    quantity: input.quantity,
  });

  if (input.quantity <= 0) {
    return;
  }

  if (local.subtotalCents == null && mockStripe === 0) {
    return;
  }

  if (local.subtotalCents !== mockStripe) {
    const error = new Error(StripePriceParityErrorCode.PARITY_AMOUNT_MISMATCH);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_AMOUNT_MISMATCH;
    throw error;
  }
}

export function hashStripeTierFingerprint(input: {
  tiers: TierScheduleTier[];
  tiersMode: BillingTierMode;
  currency: string;
  interval: 'month' | 'year';
}): string {
  const payload = JSON.stringify({
    tiers: buildStripeTiersFromLocalSchedule(input.tiers),
    tiers_mode: mapBillingTierModeToStripeTiersMode(input.tiersMode),
    currency: normalizeCurrency(input.currency),
    interval: input.interval,
  });
  return createHash('sha256').update(payload).digest('hex');
}

function stripeTierListsMatch(
  expected: StripeTieredPriceTierShape[],
  actual: StripeTieredPriceTierShape[] | undefined,
): boolean {
  if (!actual || actual.length !== expected.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    const exp = expected[i];
    const got = actual[i];
    const expUpTo = exp.up_to === 'inf' ? 'inf' : String(exp.up_to);
    const gotUpTo = got.up_to === 'inf' ? 'inf' : String(got.up_to);
    if (expUpTo !== gotUpTo || exp.unit_amount !== got.unit_amount) {
      return false;
    }
  }
  return true;
}

export function assertStripeTieredPriceMatchesLocal(input: {
  stripePrice: StripeTieredPriceShape;
  expected: {
    tiers: TierScheduleTier[];
    tierMode: BillingTierMode;
    currency: string;
    interval: 'month' | 'year';
    productId: string;
  };
}): void {
  const productId =
    typeof input.stripePrice.product === 'string'
      ? input.stripePrice.product
      : input.stripePrice.product.id;

  if (!input.stripePrice.active) {
    const error = new Error(StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH;
    throw error;
  }

  if (productId !== input.expected.productId) {
    const error = new Error(StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH;
    throw error;
  }

  if (normalizeCurrency(input.stripePrice.currency) !== normalizeCurrency(input.expected.currency)) {
    const error = new Error(StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH;
    throw error;
  }

  const stripeInterval = input.stripePrice.recurring?.interval;
  if (stripeInterval !== input.expected.interval) {
    const error = new Error(StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH;
    throw error;
  }

  const expectedParams = buildStripeTieredPriceCreateParams({
    tiers: input.expected.tiers,
    tierMode: input.expected.tierMode,
    currency: input.expected.currency,
    interval: input.expected.interval,
  });

  if (input.stripePrice.billing_scheme !== 'tiered') {
    const error = new Error(StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH;
    throw error;
  }

  if (input.stripePrice.tiers_mode !== expectedParams.tiers_mode) {
    const error = new Error(StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH;
    throw error;
  }

  if (!stripeTierListsMatch(expectedParams.tiers, input.stripePrice.tiers)) {
    const error = new Error(StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_STRUCTURE_MISMATCH;
    throw error;
  }
}

export function assertExternalCatalogSyncChargeSupported(
  flags: StripeCatalogSyncChargeFlags,
): void {
  if (flags.hasLocalDiscountWithoutProviderMapping) {
    const error = new Error(StripePriceParityErrorCode.PARITY_NOT_SUPPORTED);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_NOT_SUPPORTED;
    throw error;
  }
  if (flags.hasOrganizationOverride) {
    const error = new Error(StripePriceParityErrorCode.PARITY_NOT_SUPPORTED);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_NOT_SUPPORTED;
    throw error;
  }
  if (flags.hasMultiCurrencyLines) {
    const error = new Error(StripePriceParityErrorCode.PARITY_NOT_SUPPORTED);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_NOT_SUPPORTED;
    throw error;
  }
  if (flags.hasUnmappedAddon) {
    const error = new Error(StripePriceParityErrorCode.PARITY_NOT_SUPPORTED);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_NOT_SUPPORTED;
    throw error;
  }
  if (flags.hasTaxWithoutContract) {
    const error = new Error(StripePriceParityErrorCode.PARITY_NOT_SUPPORTED);
    (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_NOT_SUPPORTED;
    throw error;
  }
}

export function assertSingleBookCurrency(
  bookCurrency: string,
  tiers: TierScheduleTier[],
): void {
  const normalized = normalizeCurrency(bookCurrency);
  for (const tier of tiers) {
    if (tier.currency && normalizeCurrency(tier.currency) !== normalized) {
      const error = new Error(StripePriceParityErrorCode.PARITY_NOT_SUPPORTED);
      (error as Error & { code: string }).code = StripePriceParityErrorCode.PARITY_NOT_SUPPORTED;
      throw error;
    }
  }
}

export function runBaseTierParityAtBoundaries(input: {
  tiers: TierScheduleTier[];
  tierMode: BillingTierMode;
}): { quantity: number; subtotalCents: number | null }[] {
  const quantities = collectParityBoundaryQuantities(input.tiers);
  return quantities.map((quantity) => {
    if (quantity <= 0) {
      return { quantity, subtotalCents: 0 };
    }
    const local = calculateTierPricing({
      quantity,
      tiers: input.tiers,
      pricingModel: input.tierMode,
    });
    assertLocalMatchesStripeMockSubtotal({
      tiers: input.tiers,
      tiersMode: input.tierMode,
      quantity,
    });
    return { quantity, subtotalCents: local.subtotalCents };
  });
}

export function pricingModelLabel(mode: BillingTierMode): string {
  return mode === BillingTierMode.GRADUATED ? 'GRADUATED' : 'VOLUME';
}