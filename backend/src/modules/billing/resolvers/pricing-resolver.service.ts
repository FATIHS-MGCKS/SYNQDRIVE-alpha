import { Injectable, Logger } from '@nestjs/common';
import {
  BillingOrgPriceOverrideStatus,
  BillingPriceVersionStatus,
  BillingSubscriptionItemRole,
  BillingSubscriptionItemStatus,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { BillingPriceResolutionService } from '../billing-price-resolution.service';
import {
  BillingPriceResolutionSource,
  BillingPricingErrorCode,
} from '../domain/billing-pricing.errors';
import {
  applyDiscounts,
  AppliedDiscountLine,
} from '../domain/discount-calculator';
import {
  ResolvedDiscount,
  ResolvedItemPricing,
  ResolvedPriceAssignment,
} from '../domain/billing-resolver.types';
import {
  type BaseSubscriptionItemAt,
  isPricebookResolverV2Enabled,
  resolveBaseSubscriptionItemAsOf,
} from '../domain/billing-base-subscription-item-as-of';
import { PricebookService } from '../pricebook.service';

type ResolvedBaseItemPointers = {
  id: string;
  priceBookId: string | null;
  priceVersionId: string | null;
} | null;

/** Proposed contract assignment for read-only financial preview (no persistence). */
export interface ProposedContractPreviewInput {
  priceVersionId?: string | null;
  priceBookId?: string | null;
}

export interface PreviewFinancialChangeInput {
  organizationId: string;
  billableQuantity: number;
  asOf?: Date;
  /** Discounts currently in effect; resolved by caller (e.g. DiscountResolver). */
  currentDiscounts?: ResolvedDiscount[];
  /** Optional contract overrides (price version / book) for the proposed side. */
  proposedContract?: ProposedContractPreviewInput;
  /** Full discount set on the proposed side; defaults to `currentDiscounts`. */
  proposedDiscounts?: ResolvedDiscount[];
}

export interface FinancialPreviewSide {
  priceBookId: string | null;
  priceVersionId: string | null;
  currency: string | null;
  unitPriceCents: number | null;
  baseAmountCents: number | null;
  totalDiscountCents: number | null;
  amountAfterDiscountCents: number | null;
  appliedDiscounts: AppliedDiscountLine[];
  calculationStatus: ResolvedItemPricing['calculationStatus'] | 'UNAVAILABLE';
  pricingErrorCode: BillingPricingErrorCode | null;
  priceResolutionSource: BillingPriceResolutionSource | null;
}

export interface FinancialChangePreviewDelta {
  baseAmountCents: number | null;
  totalDiscountCents: number | null;
  amountAfterDiscountCents: number | null;
  unitPriceCents: number | null;
}

/**
 * Read-only financial preview for contract and discount changes (SUB-P2-PR-032 / SUB-F-016).
 * CAT-03: never mutates provider state; no Stripe execution.
 */
export interface FinancialChangePreview {
  organizationId: string;
  mutating: false;
  financialActivation: 'NONE';
  providerWrites: 'NONE';
  available: boolean;
  resolvedAt: string;
  warnings: string[];
  current: FinancialPreviewSide;
  proposed: FinancialPreviewSide;
  delta: FinancialChangePreviewDelta;
}

export interface ResolvePriceAssignmentOptions {
  asOf?: Date;
  /** When true, archived versions may be read for historical display only. */
  allowArchivedVersion?: boolean;
}

export interface ResolveItemPricingInput {
  organizationId: string;
  billableQuantity: number;
  asOf?: Date;
  allowArchivedVersion?: boolean;
  discounts?: ResolvedDiscount[];
}

/** @deprecated Prefer resolveItemPricingForOrganization — explicit org-scoped resolution. */
export interface ResolveItemPricingLegacyInput {
  billableQuantity: number;
  asOf?: Date;
  priceBookId?: string | null;
  priceVersionId?: string | null;
  discounts?: ResolvedDiscount[];
}

@Injectable()
export class PricingResolverService {
  private readonly logger = new Logger(PricingResolverService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pricebook: PricebookService,
    private readonly priceResolution: BillingPriceResolutionService,
  ) {}

  async resolvePriceAssignment(
    organizationId: string,
    opts: ResolvePriceAssignmentOptions = {},
  ): Promise<ResolvedPriceAssignment> {
    const asOf = opts.asOf ?? new Date();
    const allowArchived = opts.allowArchivedVersion ?? false;

    const baseAtV2 = isPricebookResolverV2Enabled()
      ? await resolveBaseSubscriptionItemAsOf(this.prisma, organizationId, asOf)
      : null;

    const subscription = await this.loadSubscriptionForAssignment(
      organizationId,
      asOf,
      baseAtV2,
    );

    if (!subscription) {
      return this.unresolvedAssignment(organizationId, asOf, {
        pricingErrorCode: BillingPricingErrorCode.BILLING_SUBSCRIPTION_NOT_FOUND,
        source: 'UNRESOLVED',
      });
    }

    if (subscription.organizationId !== organizationId) {
      return this.unresolvedAssignment(organizationId, asOf, {
        pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_NOT_ASSIGNED,
        source: 'UNRESOLVED',
      });
    }

    const baseItem = await this.resolveBaseItemPointers(
      organizationId,
      subscription.id,
      baseAtV2,
    );

    if (baseItem?.priceVersionId) {
      const versionOk = await this.validateVersionForSelection(
        baseItem.priceVersionId,
        asOf,
        allowArchived,
      );
      if (versionOk.valid) {
        return {
          organizationId,
          subscriptionId: subscription.id,
          subscriptionItemId: baseItem.id,
          priceBookId: versionOk.priceBookId ?? baseItem.priceBookId,
          priceVersionId: baseItem.priceVersionId,
          source: 'SUBSCRIPTION_ITEM_VERSION',
          legacyFallbackUsed: false,
          pricingErrorCode: null,
          resolvedAt: asOf,
        };
      }
      return this.unresolvedAssignment(organizationId, asOf, {
        subscriptionId: subscription.id,
        subscriptionItemId: baseItem.id,
        pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_VERSION_INVALID,
        source: 'SUBSCRIPTION_ITEM_VERSION',
      });
    }

    if (baseItem?.priceBookId) {
      const activeVersion = await this.pricebook.findActiveVersion(baseItem.priceBookId, asOf);
      if (activeVersion) {
        return {
          organizationId,
          subscriptionId: subscription.id,
          subscriptionItemId: baseItem.id,
          priceBookId: baseItem.priceBookId,
          priceVersionId: activeVersion.id,
          source: 'SUBSCRIPTION_ITEM_PRICE_BOOK',
          legacyFallbackUsed: false,
          pricingErrorCode: null,
          resolvedAt: asOf,
        };
      }
      return this.unresolvedAssignment(organizationId, asOf, {
        subscriptionId: subscription.id,
        subscriptionItemId: baseItem.id,
        priceBookId: baseItem.priceBookId,
        pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_VERSION_INVALID,
        source: 'SUBSCRIPTION_ITEM_PRICE_BOOK',
      });
    }

    if (subscription.priceVersionId) {
      const versionOk = await this.validateVersionForSelection(
        subscription.priceVersionId,
        asOf,
        allowArchived,
      );
      if (versionOk.valid) {
        return {
          organizationId,
          subscriptionId: subscription.id,
          subscriptionItemId: null,
          priceBookId: versionOk.priceBookId ?? subscription.priceBookId,
          priceVersionId: subscription.priceVersionId,
          source: 'LEGACY_SUBSCRIPTION_CONTRACT',
          legacyFallbackUsed: false,
          pricingErrorCode: null,
          resolvedAt: asOf,
        };
      }
      return this.unresolvedAssignment(organizationId, asOf, {
        subscriptionId: subscription.id,
        priceBookId: subscription.priceBookId,
        pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_VERSION_INVALID,
        source: 'LEGACY_SUBSCRIPTION_CONTRACT',
      });
    }

    if (subscription.priceBookId) {
      const activeVersion = await this.pricebook.findActiveVersion(
        subscription.priceBookId,
        asOf,
      );
      if (activeVersion) {
        return {
          organizationId,
          subscriptionId: subscription.id,
          subscriptionItemId: null,
          priceBookId: subscription.priceBookId,
          priceVersionId: activeVersion.id,
          source: 'LEGACY_SUBSCRIPTION_CONTRACT',
          legacyFallbackUsed: false,
          pricingErrorCode: null,
          resolvedAt: asOf,
        };
      }
      return this.unresolvedAssignment(organizationId, asOf, {
        subscriptionId: subscription.id,
        priceBookId: subscription.priceBookId,
        pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_VERSION_INVALID,
        source: 'LEGACY_SUBSCRIPTION_CONTRACT',
      });
    }

    if (await this.hasLegacyMarkedData(organizationId)) {
      const config = await this.pricebook.getPricingConfiguration();
      if (config.configured && config.priceBook && config.activeVersion) {
        this.logger.warn({
          msg: 'billing.pricing.legacy_fallback_used',
          organizationId,
          priceBookId: config.priceBook.id,
          priceVersionId: config.activeVersion.id,
        });
        return {
          organizationId,
          subscriptionId: subscription.id,
          subscriptionItemId: baseItem?.id ?? null,
          priceBookId: config.priceBook.id,
          priceVersionId: config.activeVersion.id,
          source: 'LEGACY_MARKED_FALLBACK_DEFAULT',
          legacyFallbackUsed: true,
          pricingErrorCode: BillingPricingErrorCode.BILLING_LEGACY_FALLBACK_USED,
          resolvedAt: asOf,
        };
      }
    }

    return this.unresolvedAssignment(organizationId, asOf, {
      subscriptionId: subscription.id,
      subscriptionItemId: baseItem?.id ?? null,
      pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_NOT_ASSIGNED,
      source: 'UNRESOLVED',
    });
  }

  async resolveItemPricingForOrganization(
    input: ResolveItemPricingInput,
  ): Promise<ResolvedItemPricing> {
    const asOf = input.asOf ?? new Date();
    const assignment = await this.resolvePriceAssignment(input.organizationId, {
      asOf,
      allowArchivedVersion: input.allowArchivedVersion,
    });

    return this.resolveItemPricingFromAssignment(
      input.organizationId,
      assignment,
      input.billableQuantity,
      asOf,
      input.discounts,
    );
  }

  private async resolveItemPricingFromAssignment(
    organizationId: string,
    assignment: ResolvedPriceAssignment,
    billableQuantity: number,
    asOf: Date,
    discounts?: ResolvedDiscount[],
  ): Promise<ResolvedItemPricing> {
    if (assignment.organizationId !== organizationId) {
      return this.emptyPricing(billableQuantity, asOf, {
        ...assignment,
        pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_NOT_ASSIGNED,
        source: 'UNRESOLVED',
      });
    }

    if (!assignment.priceVersionId) {
      return this.emptyPricing(billableQuantity, asOf, assignment);
    }

    const baseAdjustments = (discounts ?? []).filter(
      (discount) =>
        discount.applicationPhase === 'UNIT_PRICE' || discount.applicationPhase === 'MINIMUM',
    );
    const unitPriceOverride =
      baseAdjustments.find((discount) => discount.customUnitPriceCents != null)
        ?.customUnitPriceCents ?? null;
    const minimumOverride =
      baseAdjustments.find((discount) => discount.customMonthlyMinimumCents != null)
        ?.customMonthlyMinimumCents ?? null;

    const priceResult = await this.priceResolution.calculateVolumePriceForVersion(
      assignment.priceVersionId,
      billableQuantity,
      {
        asOf,
        priceBookId: assignment.priceBookId,
        customUnitPriceCents: unitPriceOverride,
        customMonthlyMinimumCents: minimumOverride,
      },
    );

    return {
      priceBookId: priceResult.priceBookId,
      priceVersionId: priceResult.priceVersionId,
      currency: priceResult.currency,
      tier: priceResult.tier,
      unitPriceCents: priceResult.unitPriceCents,
      subtotalCents: priceResult.subtotalCents,
      totalCents: priceResult.totalCents,
      calculationStatus: priceResult.calculationStatus,
      quantity: billableQuantity,
      resolvedAt: asOf,
      priceResolutionSource: assignment.source,
      pricingErrorCode: assignment.pricingErrorCode,
      legacyFallbackUsed: assignment.legacyFallbackUsed,
    };
  }

  /**
   * Direct pricing when caller already resolved assignment (admin tools, tests).
   */
  async resolveItemPricing(input: ResolveItemPricingLegacyInput): Promise<ResolvedItemPricing> {
    const asOf = input.asOf ?? new Date();
    const baseAdjustments = (input.discounts ?? []).filter(
      (discount) =>
        discount.applicationPhase === 'UNIT_PRICE' || discount.applicationPhase === 'MINIMUM',
    );
    const unitPriceOverride =
      baseAdjustments.find((discount) => discount.customUnitPriceCents != null)
        ?.customUnitPriceCents ?? null;
    const minimumOverride =
      baseAdjustments.find((discount) => discount.customMonthlyMinimumCents != null)
        ?.customMonthlyMinimumCents ?? null;

    const priceResult = await this.priceResolution.calculateVolumePrice(input.billableQuantity, {
      priceBookId: input.priceBookId ?? undefined,
      priceVersionId: input.priceVersionId ?? undefined,
      asOf,
      customUnitPriceCents: unitPriceOverride,
      customMonthlyMinimumCents: minimumOverride,
    });

    return {
      priceBookId: priceResult.priceBookId,
      priceVersionId: priceResult.priceVersionId,
      currency: priceResult.currency,
      tier: priceResult.tier,
      unitPriceCents: priceResult.unitPriceCents,
      subtotalCents: priceResult.subtotalCents,
      totalCents: priceResult.totalCents,
      calculationStatus: priceResult.calculationStatus,
      quantity: input.billableQuantity,
      resolvedAt: asOf,
      priceResolutionSource: input.priceVersionId
        ? 'SUBSCRIPTION_ITEM_VERSION'
        : input.priceBookId
          ? 'SUBSCRIPTION_ITEM_PRICE_BOOK'
          : null,
      pricingErrorCode: null,
      legacyFallbackUsed: false,
    };
  }

  private async loadSubscriptionForAssignment(
    organizationId: string,
    _asOf: Date,
    baseAtV2: BaseSubscriptionItemAt | null,
  ): Promise<{
    id: string;
    organizationId: string;
    priceBookId: string | null;
    priceVersionId: string | null;
  } | null> {
    const select = {
      id: true,
      organizationId: true,
      priceBookId: true,
      priceVersionId: true,
    } as const;

    if (baseAtV2) {
      const anchored = await this.prisma.billingSubscription.findFirst({
        where: { id: baseAtV2.subscriptionId, organizationId },
        select,
      });
      if (anchored) {
        return anchored;
      }
    }

    return this.prisma.billingSubscription.findFirst({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select,
    });
  }

  private async resolveBaseItemPointers(
    organizationId: string,
    subscriptionId: string,
    baseAtV2: BaseSubscriptionItemAt | null,
  ): Promise<ResolvedBaseItemPointers> {
    if (isPricebookResolverV2Enabled()) {
      if (!baseAtV2) {
        return null;
      }
      if (baseAtV2.subscriptionId !== subscriptionId) {
        return null;
      }
      if (baseAtV2.organizationId !== organizationId) {
        return null;
      }
      return {
        id: baseAtV2.id,
        priceBookId: baseAtV2.priceBookId,
        priceVersionId: baseAtV2.priceVersionId,
      };
    }

    const legacyItem = await this.prisma.billingSubscriptionItem.findFirst({
      where: {
        organizationId,
        subscriptionId,
        itemRole: BillingSubscriptionItemRole.BASE_PLAN,
        status: {
          in: [BillingSubscriptionItemStatus.ACTIVE, BillingSubscriptionItemStatus.TRIALING],
        },
      },
      orderBy: { validFrom: 'desc' },
      select: {
        id: true,
        priceBookId: true,
        priceVersionId: true,
      },
    });

    return legacyItem;
  }

  private async validateVersionForSelection(
    priceVersionId: string,
    asOf: Date,
    allowArchived: boolean,
  ): Promise<{ valid: boolean; priceBookId: string | null }> {
    const version = await this.prisma.billingPriceVersion.findUnique({
      where: { id: priceVersionId },
      select: {
        id: true,
        priceBookId: true,
        status: true,
        effectiveFrom: true,
        effectiveTo: true,
      },
    });
    if (!version) {
      return { valid: false, priceBookId: null };
    }

    if (version.status === BillingPriceVersionStatus.ARCHIVED) {
      return { valid: allowArchived, priceBookId: version.priceBookId };
    }

    if (version.status !== BillingPriceVersionStatus.ACTIVE) {
      return { valid: false, priceBookId: version.priceBookId };
    }

    if (version.effectiveFrom && version.effectiveFrom > asOf) {
      return { valid: false, priceBookId: version.priceBookId };
    }
    if (version.effectiveTo && version.effectiveTo < asOf) {
      return { valid: false, priceBookId: version.priceBookId };
    }

    return { valid: true, priceBookId: version.priceBookId };
  }

  private async hasLegacyMarkedData(organizationId: string): Promise<boolean> {
    const [markedOverride, legacyQuantityEvent] = await Promise.all([
      this.prisma.billingOrganizationPriceOverride.findFirst({
        where: {
          organizationId,
          status: BillingOrgPriceOverrideStatus.ACTIVE,
          reason: { contains: '[legacy-backfill:documented]' },
        },
        select: { id: true },
      }),
      this.prisma.billingQuantityEvent.findFirst({
        where: {
          organizationId,
          idempotencyKey: { startsWith: 'legacy-backfill:quantity:v1:' },
        },
        select: { id: true },
      }),
    ]);

    return Boolean(markedOverride || legacyQuantityEvent);
  }

  private unresolvedAssignment(
    organizationId: string,
    asOf: Date,
    partial: {
      subscriptionId?: string | null;
      subscriptionItemId?: string | null;
      priceBookId?: string | null;
      pricingErrorCode: BillingPricingErrorCode;
      source: BillingPriceResolutionSource;
    },
  ): ResolvedPriceAssignment {
    return {
      organizationId,
      subscriptionId: partial.subscriptionId ?? null,
      subscriptionItemId: partial.subscriptionItemId ?? null,
      priceBookId: partial.priceBookId ?? null,
      priceVersionId: null,
      source: partial.source,
      legacyFallbackUsed: false,
      pricingErrorCode: partial.pricingErrorCode,
      resolvedAt: asOf,
    };
  }

  /**
   * Compares current vs proposed contract/discount pricing without writes (preview read API body).
   */
  async previewFinancialChange(input: PreviewFinancialChangeInput): Promise<FinancialChangePreview> {
    const asOf = input.asOf ?? new Date();
    const warnings: string[] = [];
    const currentDiscounts = input.currentDiscounts ?? [];
    const proposedDiscounts = input.proposedDiscounts ?? currentDiscounts;

    const currentAssignment = await this.resolvePriceAssignment(input.organizationId, { asOf });
    if (currentAssignment.organizationId !== input.organizationId) {
      warnings.push('ORGANIZATION_SCOPE_MISMATCH');
    }

    const proposedAssignment = await this.resolveProposedPriceAssignment(
      input.organizationId,
      currentAssignment,
      input.proposedContract,
      asOf,
    );

    const [current, proposed] = await Promise.all([
      this.buildFinancialPreviewSide(
        input.organizationId,
        currentAssignment,
        input.billableQuantity,
        currentDiscounts,
        asOf,
        warnings,
      ),
      this.buildFinancialPreviewSide(
        input.organizationId,
        proposedAssignment,
        input.billableQuantity,
        proposedDiscounts,
        asOf,
        warnings,
      ),
    ]);

    const delta = this.computeFinancialDelta(current, proposed);
    const available =
      current.amountAfterDiscountCents != null || proposed.amountAfterDiscountCents != null;

    if (!available) {
      warnings.push('FINANCIAL_PREVIEW_UNAVAILABLE');
    }

    return {
      organizationId: input.organizationId,
      mutating: false,
      financialActivation: 'NONE',
      providerWrites: 'NONE',
      available,
      resolvedAt: asOf.toISOString(),
      warnings,
      current,
      proposed,
      delta,
    };
  }

  private async resolveProposedPriceAssignment(
    organizationId: string,
    current: ResolvedPriceAssignment,
    proposed: ProposedContractPreviewInput | undefined,
    asOf: Date,
  ): Promise<ResolvedPriceAssignment> {
    if (!proposed?.priceVersionId && !proposed?.priceBookId) {
      return current;
    }

    const base: ResolvedPriceAssignment = {
      ...current,
      organizationId,
      resolvedAt: asOf,
    };

    if (proposed.priceVersionId) {
      const versionOk = await this.validateVersionForSelection(
        proposed.priceVersionId,
        asOf,
        false,
      );
      if (!versionOk.valid) {
        return {
          ...base,
          priceVersionId: null,
          priceBookId: proposed.priceBookId ?? versionOk.priceBookId ?? base.priceBookId,
          source: 'UNRESOLVED',
          pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_VERSION_INVALID,
        };
      }
      return {
        ...base,
        priceBookId: proposed.priceBookId ?? versionOk.priceBookId ?? base.priceBookId,
        priceVersionId: proposed.priceVersionId,
        source: 'SUBSCRIPTION_ITEM_VERSION',
        legacyFallbackUsed: false,
        pricingErrorCode: null,
      };
    }

    const priceBookId = proposed.priceBookId!;
    const activeVersion = await this.pricebook.findActiveVersion(priceBookId, asOf);
    if (!activeVersion) {
      return {
        ...base,
        priceBookId,
        priceVersionId: null,
        source: 'SUBSCRIPTION_ITEM_PRICE_BOOK',
        pricingErrorCode: BillingPricingErrorCode.BILLING_PRICE_VERSION_INVALID,
      };
    }

    return {
      ...base,
      priceBookId,
      priceVersionId: activeVersion.id,
      source: 'SUBSCRIPTION_ITEM_PRICE_BOOK',
      legacyFallbackUsed: false,
      pricingErrorCode: null,
    };
  }

  private async buildFinancialPreviewSide(
    organizationId: string,
    assignment: ResolvedPriceAssignment,
    billableQuantity: number,
    discounts: ResolvedDiscount[],
    asOf: Date,
    warnings: string[],
  ): Promise<FinancialPreviewSide> {
    if (assignment.pricingErrorCode) {
      warnings.push(assignment.pricingErrorCode);
    }
    if (assignment.legacyFallbackUsed) {
      warnings.push('BILLING_LEGACY_FALLBACK_USED');
    }

    const pricing = await this.resolveItemPricingFromAssignment(
      organizationId,
      assignment,
      billableQuantity,
      asOf,
      discounts,
    );

    if (!assignment.priceVersionId || pricing.subtotalCents == null) {
      return {
        priceBookId: assignment.priceBookId,
        priceVersionId: assignment.priceVersionId,
        currency: pricing.currency,
        unitPriceCents: pricing.unitPriceCents,
        baseAmountCents: pricing.subtotalCents,
        totalDiscountCents: null,
        amountAfterDiscountCents: null,
        appliedDiscounts: [],
        calculationStatus:
          pricing.calculationStatus === 'NO_ACTIVE_PRICE_VERSION'
            ? 'UNAVAILABLE'
            : pricing.calculationStatus,
        pricingErrorCode: assignment.pricingErrorCode,
        priceResolutionSource: assignment.source,
      };
    }

    const currency = pricing.currency ?? 'EUR';
    const baseAmountCents = pricing.subtotalCents;
    const discountResult = applyDiscounts({
      baseAmountCents,
      currency,
      discounts,
      asOf,
      subscriptionItemId: assignment.subscriptionItemId,
    });
    warnings.push(...discountResult.warnings);
    for (const skipped of discountResult.skippedDiscounts) {
      warnings.push(skipped.code);
    }

    return {
      priceBookId: pricing.priceBookId,
      priceVersionId: pricing.priceVersionId,
      currency,
      unitPriceCents: pricing.unitPriceCents,
      baseAmountCents,
      totalDiscountCents: discountResult.totalDiscountCents,
      amountAfterDiscountCents: discountResult.amountAfterDiscountCents,
      appliedDiscounts: discountResult.appliedDiscounts,
      calculationStatus: pricing.calculationStatus,
      pricingErrorCode: assignment.pricingErrorCode,
      priceResolutionSource: assignment.source,
    };
  }

  private computeFinancialDelta(
    current: FinancialPreviewSide,
    proposed: FinancialPreviewSide,
  ): FinancialChangePreviewDelta {
    return {
      baseAmountCents: this.diffCents(current.baseAmountCents, proposed.baseAmountCents),
      totalDiscountCents: this.diffCents(
        current.totalDiscountCents,
        proposed.totalDiscountCents,
      ),
      amountAfterDiscountCents: this.diffCents(
        current.amountAfterDiscountCents,
        proposed.amountAfterDiscountCents,
      ),
      unitPriceCents: this.diffCents(current.unitPriceCents, proposed.unitPriceCents),
    };
  }

  private diffCents(before: number | null, after: number | null): number | null {
    if (before == null || after == null) return null;
    return after - before;
  }

  private emptyPricing(
    quantity: number,
    asOf: Date,
    assignment: ResolvedPriceAssignment,
  ): ResolvedItemPricing {
    return {
      priceBookId: assignment.priceBookId,
      priceVersionId: null,
      currency: null,
      tier: null,
      unitPriceCents: null,
      subtotalCents: null,
      totalCents: null,
      calculationStatus: 'NO_ACTIVE_PRICE_VERSION' as ResolvedItemPricing['calculationStatus'],
      quantity,
      resolvedAt: asOf,
      priceResolutionSource: assignment.source,
      pricingErrorCode: assignment.pricingErrorCode,
      legacyFallbackUsed: assignment.legacyFallbackUsed,
    };
  }

  private selectPrimaryDiscount(discounts: ResolvedDiscount[]): ResolvedDiscount | null {
    const baseAdjustments = discounts.filter(
      (discount) =>
        discount.applicationPhase === 'UNIT_PRICE' || discount.applicationPhase === 'MINIMUM',
    );
    if (baseAdjustments.length === 0) return null;
    return [...baseAdjustments].sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return b.validFrom.getTime() - a.validFrom.getTime();
    })[0];
  }
}
