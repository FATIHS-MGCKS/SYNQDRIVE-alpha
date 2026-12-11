import { Injectable, NotFoundException } from '@nestjs/common';
import {
  BillingInterval,
  BillingModel,
  BillingPriceVersionStatus,
  BillingTierMode,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { calculateVolumePricing } from './billing-calculation.util';
import {
  SaveDraftMutationInput,
  PricebookMutationAuthorityService,
} from './pricebook-mutation-authority.service';

export interface CreatePriceBookInput {
  name: string;
  productKey: string;
  billingModel?: BillingModel;
  interval?: BillingInterval;
  currency?: string;
  isDefault?: boolean;
}

export interface UpsertTierInput {
  minVehicles: number;
  maxVehicles?: number | null;
  unitPriceCents?: number | null;
  sortOrder?: number;
}

export interface SimulatePriceVersionInput {
  vehicleCount: number;
  discountPercentBps?: number;
  discountCents?: number;
  taxRateBps?: number;
}

export interface SimulatePriceVersionResult {
  priceVersionId: string;
  vehicleCount: number;
  pricingModel: string;
  tierMode: BillingTierMode;
  currency: string;
  calculationStatus: string;
  matchedTier: {
    minVehicles: number;
    maxVehicles: number | null;
    unitPriceCents: number | null;
  } | null;
  tierLines: Array<{
    tierId: string | null;
    minVehicles: number;
    maxVehicles: number | null;
    quantity: number;
    unitPriceCents: number;
    subtotalCents: number;
    sortOrder: number;
  }>;
  baseAmountCents: number | null;
  discountCents: number;
  netCents: number | null;
  taxRateBps: number | null;
  taxCents: number | null;
  grossCents: number | null;
}

@Injectable()
export class PricebookService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mutations: PricebookMutationAuthorityService,
  ) {}

  async findDefaultPriceBook(asOf: Date = new Date()) {
    const book = await this.prisma.billingPriceBook.findFirst({
      where: { isDefault: true },
    });
    if (!book) {
      return null;
    }
    const activeVersion = await this.findActiveVersion(book.id, asOf);
    return {
      ...book,
      versions: activeVersion ? [activeVersion] : [],
    };
  }

  async findActiveVersion(priceBookId: string, asOf: Date = new Date()) {
    return this.prisma.billingPriceVersion.findFirst({
      where: {
        priceBookId,
        status: BillingPriceVersionStatus.ACTIVE,
        OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: asOf } }],
        AND: [
          {
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: asOf } }],
          },
        ],
      },
      include: { tiers: { orderBy: [{ sortOrder: 'asc' }, { minVehicles: 'asc' }] } },
      orderBy: { versionNumber: 'desc' },
    });
  }

  async listPriceBooks() {
    return this.prisma.billingPriceBook.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 3,
          select: {
            id: true,
            versionNumber: true,
            versionLabel: true,
            status: true,
            effectiveFrom: true,
            publishedAt: true,
          },
        },
      },
    });
  }

  async getPriceBook(id: string) {
    const book = await this.prisma.billingPriceBook.findUnique({
      where: { id },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: { tiers: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
    if (!book) throw new NotFoundException('Price book not found');
    return book;
  }

  async listVersions(priceBookId: string) {
    await this.getPriceBook(priceBookId);
    const versions = await this.prisma.billingPriceVersion.findMany({
      where: { priceBookId },
      orderBy: { versionNumber: 'desc' },
      include: { tiers: { orderBy: { sortOrder: 'asc' } } },
    });
    const usageByVersion = await this.countVersionUsage(versions.map((version) => version.id));
    return versions.map((version) => ({
      ...version,
      usageCount: usageByVersion.get(version.id) ?? 0,
    }));
  }

  async listCatalogProducts() {
    const products = await this.prisma.billingCatalogProduct.findMany({
      orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
      include: {
        priceBooks: {
          select: {
            id: true,
            name: true,
            productKey: true,
            currency: true,
            isDefault: true,
            status: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: {
            priceBooks: true,
            subscriptionItems: true,
          },
        },
      },
    });

    return products.map((product) => ({
      id: product.id,
      key: product.key,
      name: product.name,
      description: product.description,
      productRole: product.productRole,
      status: product.status,
      sortOrder: product.sortOrder,
      priceBookCount: product._count.priceBooks,
      subscriptionItemCount: product._count.subscriptionItems,
      priceBooks: product.priceBooks,
    }));
  }

  async getVersionUsage(priceVersionId: string) {
    const version = await this.prisma.billingPriceVersion.findUnique({
      where: { id: priceVersionId },
      select: { id: true, status: true, publishedAt: true },
    });
    if (!version) throw new NotFoundException('Price version not found');

    const [subscriptions, subscriptionItems, commercialRows] = await Promise.all([
      this.prisma.billingSubscription.count({ where: { priceVersionId } }),
      this.prisma.billingSubscriptionItem.count({ where: { priceVersionId } }),
      this.prisma.$queryRaw<{ reference_count: bigint }[]>`
        SELECT (
          (SELECT count(*)::bigint FROM billing_subscriptions WHERE price_version_id = ${priceVersionId}) +
          (SELECT count(*)::bigint FROM billing_subscription_items
           WHERE price_version_id = ${priceVersionId}
              OR price_tier_id IN (
                SELECT id FROM billing_price_tiers WHERE price_version_id = ${priceVersionId}
              )) +
          (SELECT count(*)::bigint FROM billing_usage_snapshots
           WHERE price_version_id = ${priceVersionId}
              OR price_tier_id IN (
                SELECT id FROM billing_price_tiers WHERE price_version_id = ${priceVersionId}
              )) +
          (SELECT count(*)::bigint FROM billing_organization_price_overrides WHERE price_version_id = ${priceVersionId}) +
          (SELECT count(*)::bigint FROM billing_stripe_catalog_mappings WHERE price_version_id = ${priceVersionId}) +
          (SELECT count(*)::bigint FROM billing_price_version_guard_references WHERE price_version_id = ${priceVersionId})
        ) AS reference_count`,
    ]);

    const commercialReferences = Number(commercialRows[0]?.reference_count ?? 0);
    const isEditableDraft =
      version.status === BillingPriceVersionStatus.DRAFT && version.publishedAt == null;
    const deletionEligible = isEditableDraft && commercialReferences === 0;

    return {
      priceVersionId,
      subscriptions,
      subscriptionItems,
      total: subscriptions + subscriptionItems,
      deletion: {
        eligible: deletionEligible,
        commercialReferences,
        reason: deletionEligible
          ? null
          : !isEditableDraft
            ? 'NOT_EDITABLE_DRAFT'
            : 'COMMERCIAL_REFERENCES_PRESENT',
      },
    };
  }

  async simulatePriceVersion(
    priceVersionId: string,
    input: SimulatePriceVersionInput,
  ): Promise<SimulatePriceVersionResult> {
    const version = await this.prisma.billingPriceVersion.findUnique({
      where: { id: priceVersionId },
      include: {
        tiers: { orderBy: { sortOrder: 'asc' } },
        priceBook: { select: { currency: true } },
      },
    });
    if (!version) throw new NotFoundException('Price version not found');

    const pricing = calculateVolumePricing({
      vehicleCount: input.vehicleCount,
      tiers: version.tiers.map((tier) => ({
        id: tier.id,
        minVehicles: tier.minVehicles,
        maxVehicles: tier.maxVehicles,
        unitPriceCents: tier.unitPriceCents,
        sortOrder: tier.sortOrder,
      })),
      tierMode: version.tierMode,
      currency: version.priceBook.currency,
    });

    const baseAmountCents = pricing.subtotalCents ?? pricing.totalCents;
    let discountCents = input.discountCents ?? 0;
    if (input.discountPercentBps != null && baseAmountCents != null && baseAmountCents > 0) {
      discountCents += Math.round((baseAmountCents * input.discountPercentBps) / 10_000);
    }
    if (baseAmountCents != null) {
      discountCents = Math.min(discountCents, baseAmountCents);
    }

    const netCents = baseAmountCents != null ? Math.max(0, baseAmountCents - discountCents) : null;
    const taxRateBps = input.taxRateBps ?? 1900;
    const taxCents = netCents != null ? Math.round((netCents * taxRateBps) / 10_000) : null;
    const grossCents = netCents != null && taxCents != null ? netCents + taxCents : null;

    return {
      priceVersionId,
      vehicleCount: input.vehicleCount,
      pricingModel: pricing.pricingModel,
      tierMode: version.tierMode,
      currency: version.priceBook.currency,
      calculationStatus: pricing.calculationStatus,
      matchedTier: pricing.tier
        ? {
            minVehicles: pricing.tier.minVehicles,
            maxVehicles: pricing.tier.maxVehicles,
            unitPriceCents: pricing.tier.unitPriceCents,
          }
        : null,
      tierLines: pricing.tierLines.map((line) => ({
        tierId: line.tierId,
        minVehicles: line.minVehicles,
        maxVehicles: line.maxVehicles,
        quantity: line.quantity,
        unitPriceCents: line.unitPriceCents,
        subtotalCents: line.subtotalCents,
        sortOrder: line.sortOrder,
      })),
      baseAmountCents,
      discountCents,
      netCents,
      taxRateBps: netCents != null ? taxRateBps : null,
      taxCents,
      grossCents,
    };
  }

  private async countVersionUsage(versionIds: string[]): Promise<Map<string, number>> {
    if (versionIds.length === 0) return new Map();

    const [subscriptionRows, itemRows] = await Promise.all([
      this.prisma.billingSubscription.groupBy({
        by: ['priceVersionId'],
        where: { priceVersionId: { in: versionIds } },
        _count: { _all: true },
      }),
      this.prisma.billingSubscriptionItem.groupBy({
        by: ['priceVersionId'],
        where: { priceVersionId: { in: versionIds } },
        _count: { _all: true },
      }),
    ]);

    const usage = new Map<string, number>();
    for (const row of subscriptionRows) {
      if (!row.priceVersionId) continue;
      usage.set(row.priceVersionId, (usage.get(row.priceVersionId) ?? 0) + row._count._all);
    }
    for (const row of itemRows) {
      if (!row.priceVersionId) continue;
      usage.set(row.priceVersionId, (usage.get(row.priceVersionId) ?? 0) + row._count._all);
    }
    return usage;
  }

  async getVersionWithTiers(priceVersionId: string) {
    return this.prisma.billingPriceVersion.findUnique({
      where: { id: priceVersionId },
      include: { tiers: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async patchDraftVersion(
    priceVersionId: string,
    patch: {
      lockVersion: number;
      versionLabel?: string;
      effectiveFrom?: Date | null;
      tierMode?: BillingTierMode;
    },
    actorUserId?: string,
  ) {
    return this.mutations.patchDraftVersionLegacy(priceVersionId, patch, actorUserId);
  }

  async saveDraftVersion(
    priceVersionId: string,
    input: SaveDraftMutationInput,
    actorUserId?: string,
  ) {
    return this.mutations.saveDraftVersion(priceVersionId, input, actorUserId);
  }

  async duplicatePublishedAsDraft(priceVersionId: string, actorUserId?: string) {
    return this.mutations.duplicatePublishedAsDraft(priceVersionId, actorUserId);
  }

  async archiveVersion(priceVersionId: string, actorUserId?: string) {
    return this.mutations.archiveDraftVersion(priceVersionId, actorUserId);
  }

  async cancelScheduledPriceVersion(priceVersionId: string, actorUserId?: string) {
    return this.mutations.cancelScheduledPriceVersion(priceVersionId, actorUserId);
  }

  async deleteDraftVersion(priceVersionId: string, actorUserId?: string) {
    return this.mutations.deleteDraftVersion(priceVersionId, actorUserId);
  }

  async createPriceBook(input: CreatePriceBookInput, actorUserId?: string) {
    return this.mutations.createPriceBook(input, actorUserId);
  }

  async createDraftVersion(
    priceBookId: string,
    opts?: { versionLabel?: string; tierMode?: BillingTierMode; actorUserId?: string },
  ) {
    return this.mutations.createDraftVersion(priceBookId, opts ?? {});
  }

  async replaceDraftTiers(
    priceVersionId: string,
    lockVersion: number,
    tiers: UpsertTierInput[],
    actorUserId?: string,
  ) {
    return this.mutations.replaceDraftTiersLegacy(priceVersionId, lockVersion, tiers, actorUserId);
  }

  async publishVersion(
    priceVersionId: string,
    actorUserId?: string,
    effectiveFrom?: Date,
    allowUnpriced = false,
  ) {
    return this.mutations.publishVersion(priceVersionId, {
      actorUserId,
      effectiveFrom,
      allowUnpriced,
    });
  }

  async getPricingConfiguration() {
    const book = await this.findDefaultPriceBook();
    if (!book) {
      return {
        configured: false,
        reason: 'NO_DEFAULT_PRICEBOOK',
        priceBook: null,
        activeVersion: null,
      };
    }

    const activeVersion = book.versions[0] ?? null;
    if (!activeVersion) {
      return {
        configured: false,
        reason: 'NO_ACTIVE_PRICE_VERSION',
        priceBook: book,
        activeVersion: null,
      };
    }

    return {
      configured: true,
      reason: null,
      priceBook: book,
      activeVersion,
    };
  }
}
