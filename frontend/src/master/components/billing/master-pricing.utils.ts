import type { TranslationKey } from '../../../i18n/translations/en';
import type {
  AdminBillingCatalogProductDto,
  AdminBillingPriceTierDto,
  AdminBillingPriceVersionDto,
} from '../../types/admin-billing.types';

export type MasterPricingSubTab =
  | 'products'
  | 'versions'
  | 'tiers'
  | 'simulation'
  | 'stripe';

export const MASTER_PRICING_SUB_TABS: Array<{ id: MasterPricingSubTab; label: string }> = [
  { id: 'products', label: 'Produkte' },
  { id: 'versions', label: 'Versionen' },
  { id: 'tiers', label: 'Staffeln' },
  { id: 'simulation', label: 'Simulation' },
  { id: 'stripe', label: 'Stripe' },
];

export type PriceVersionDisplayStatus = 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED';

export function eurosToCents(value: string | number): number | null {
  if (value === '' || value == null) return null;
  const normalized = String(value).trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}

export function centsToEuroInput(value: number | null | undefined): string {
  if (value == null) return '';
  return (value / 100).toFixed(2).replace('.', ',');
}

export function parseEuroInput(value: string): number | null {
  return eurosToCents(value);
}

export function resolvePriceVersionDisplayStatus(
  version: Pick<AdminBillingPriceVersionDto, 'status' | 'effectiveFrom'>,
  now = Date.now(),
): PriceVersionDisplayStatus {
  if (version.status === 'DRAFT') return 'DRAFT';
  if (version.status === 'ARCHIVED') return 'ARCHIVED';
  if (version.status === 'ACTIVE') {
    const effectiveFrom = version.effectiveFrom ? Date.parse(version.effectiveFrom) : null;
    if (effectiveFrom != null && effectiveFrom > now) return 'SCHEDULED';
    return 'PUBLISHED';
  }
  return 'DRAFT';
}

export function priceVersionDisplayStatusKey(status: PriceVersionDisplayStatus): TranslationKey {
  switch (status) {
    case 'DRAFT':
      return 'master.billing.pricing.versionStatus.draft';
    case 'PUBLISHED':
      return 'master.billing.pricing.versionStatus.published';
    case 'SCHEDULED':
      return 'master.billing.pricing.versionStatus.scheduled';
    case 'ARCHIVED':
      return 'master.billing.pricing.versionStatus.archived';
    default:
      return 'master.billing.pricing.versionStatus.draft';
  }
}

export function priceVersionDisplayStatusTone(status: PriceVersionDisplayStatus): string {
  switch (status) {
    case 'PUBLISHED':
      return 'sq-tone-success';
    case 'SCHEDULED':
      return 'sq-tone-info';
    case 'ARCHIVED':
      return 'sq-tone-neutral';
    default:
      return 'sq-tone-warning';
  }
}

export function pricingModelKey(model: string): TranslationKey {
  if (model === 'GRADUATED') return 'master.billing.pricing.pricingModel.graduated';
  if (model === 'VOLUME') return 'master.billing.pricing.pricingModel.volume';
  return 'master.billing.pricing.pricingModel.unknown';
}

export function tierModeKey(mode: string): TranslationKey {
  return pricingModelKey(mode);
}

export function catalogProductRoleKey(role: string): TranslationKey {
  if (role === 'BASE_PLAN') return 'master.billing.pricing.catalog.role.basePlan';
  if (role === 'ADDON') return 'master.billing.pricing.catalog.role.addon';
  return 'master.billing.pricing.catalog.role.unknown';
}

export function catalogProductStatusKey(status: string): TranslationKey {
  if (status === 'ACTIVE') return 'master.billing.pricing.catalog.status.active';
  if (status === 'INACTIVE') return 'master.billing.pricing.catalog.status.inactive';
  return 'master.billing.pricing.catalog.status.unknown';
}

export function isPublishedVersionEditable(
  version: Pick<AdminBillingPriceVersionDto, 'status'>,
): boolean {
  return version.status === 'DRAFT';
}

export function baseCatalogProducts(products: AdminBillingCatalogProductDto[]) {
  return products.filter((product) => product.productRole === 'BASE_PLAN');
}

export function addonCatalogProducts(products: AdminBillingCatalogProductDto[]) {
  return products.filter((product) => product.productRole === 'ADDON');
}

export type TierValidationKind =
  | 'overlap'
  | 'gap'
  | 'missing_price'
  | 'invalid_range'
  | 'first_tier'
  | 'unlimited';

export interface TierValidationIssue {
  tierIndex: number;
  kind: TierValidationKind;
}

export function tierValidationIssueKey(kind: TierValidationKind): TranslationKey {
  switch (kind) {
    case 'gap':
      return 'master.billing.pricing.tier.issue.gap';
    case 'overlap':
      return 'master.billing.pricing.tier.issue.overlap';
    case 'missing_price':
      return 'master.billing.pricing.tier.issue.missingPrice';
    case 'invalid_range':
      return 'master.billing.pricing.tier.issue.invalidRange';
    case 'first_tier':
      return 'master.billing.pricing.tier.issue.firstTier';
    case 'unlimited':
      return 'master.billing.pricing.tier.issue.unlimitedNotLast';
    default:
      return 'master.billing.pricing.tier.issue.gap';
  }
}

export function validateTierRows(tiers: AdminBillingPriceTierDto[]): TierValidationIssue[] {
  const issues: TierValidationIssue[] = [];
  const sorted = [...tiers].sort((a, b) => a.minVehicles - b.minVehicles);

  if (sorted.length > 0 && sorted[0].minVehicles !== 1) {
    issues.push({
      tierIndex: tiers.indexOf(sorted[0]),
      kind: 'first_tier',
    });
  }

  sorted.forEach((tier) => {
    const tierIndex = tiers.indexOf(tier);
    if (tier.maxVehicles != null && tier.maxVehicles < tier.minVehicles) {
      issues.push({
        tierIndex,
        kind: 'invalid_range',
      });
    }
    if (tier.unitPriceCents == null) {
      issues.push({
        tierIndex,
        kind: 'missing_price',
      });
    }
    if (tier.maxVehicles == null && tier !== sorted[sorted.length - 1]) {
      issues.push({
        tierIndex,
        kind: 'unlimited',
      });
    }
  });

  for (let index = 1; index < sorted.length; index++) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    const currentIndex = tiers.indexOf(current);

    if (previous.maxVehicles == null) {
      issues.push({
        tierIndex: currentIndex,
        kind: 'unlimited',
      });
      continue;
    }

    if (current.minVehicles <= previous.maxVehicles) {
      issues.push({
        tierIndex: currentIndex,
        kind: 'overlap',
      });
    } else if (current.minVehicles !== previous.maxVehicles + 1) {
      issues.push({
        tierIndex: currentIndex,
        kind: 'gap',
      });
    }
  }

  return issues;
}

export function resolveStripeCatalogErrorKey(error: unknown): TranslationKey | null {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('STRIPE_CATALOG_VERSION_NOT_PUBLISHED')) {
    return 'master.billing.pricing.stripe.error.notPublished';
  }
  if (message.includes('STRIPE_CATALOG_MODE_MISMATCH')) {
    return 'master.billing.pricing.stripe.error.modeMismatch';
  }
  if (message.includes('STRIPE_CATALOG_DUPLICATE_PRICE_ID')) {
    return 'master.billing.pricing.stripe.error.duplicatePriceId';
  }
  if (message.includes('STRIPE_CATALOG_CURRENCY_MISMATCH')) {
    return 'master.billing.pricing.stripe.error.currencyMismatch';
  }
  if (message.includes('STRIPE_CATALOG_INTERVAL_MISMATCH')) {
    return 'master.billing.pricing.stripe.error.intervalMismatch';
  }
  return null;
}