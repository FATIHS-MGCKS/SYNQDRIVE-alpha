import {
  BillingOrgPriceOverrideStatus,
  BillingPriceVersionStatus,
  BillingSubscriptionItemRole,
  BillingSubscriptionItemStatus,
  BillingUsageCalculationStatus,
} from '@prisma/client';
import { DiscountKind } from '../domain/billing-domain.types';
import { BillingPricingErrorCode } from '../domain/billing-pricing.errors';
import { ResolvedDiscount } from '../domain/billing-resolver.types';
import { PricingResolverService } from './pricing-resolver.service';

describe('PricingResolverService (Prompt 10)', () => {
  const prisma = {
    billingSubscription: { findFirst: jest.fn() },
    billingSubscriptionItem: { findFirst: jest.fn(), findMany: jest.fn() },
    billingPriceVersion: { findUnique: jest.fn() },
    billingOrganizationPriceOverride: { findFirst: jest.fn() },
    billingQuantityEvent: { findFirst: jest.fn() },
  };

  const pricebook = {
    findActiveVersion: jest.fn(),
    getPricingConfiguration: jest.fn(),
  };

  const priceResolution = {
    calculateVolumePriceForVersion: jest.fn(),
    calculateVolumePrice: jest.fn(),
  };

  let service: PricingResolverService;

  const asOf = new Date('2026-07-15T12:00:00.000Z');

  beforeEach(() => {
    jest.resetAllMocks();
    service = new PricingResolverService(
      prisma as never,
      pricebook as never,
      priceResolution as never,
    );

    prisma.billingSubscription.findFirst.mockImplementation(({ where }: { where: { organizationId: string } }) =>
      Promise.resolve({
        id: `sub-${where.organizationId}`,
        organizationId: where.organizationId,
        priceBookId: null,
        priceVersionId: null,
      }),
    );
    prisma.billingSubscriptionItem.findFirst.mockResolvedValue(null);
    prisma.billingOrganizationPriceOverride.findFirst.mockResolvedValue(null);
    prisma.billingQuantityEvent.findFirst.mockResolvedValue(null);
    prisma.billingPriceVersion.findUnique.mockResolvedValue({
      id: 'ver-rental',
      priceBookId: 'book-rental',
      status: BillingPriceVersionStatus.ACTIVE,
      effectiveFrom: new Date('2026-01-01'),
      effectiveTo: null,
    });
    priceResolution.calculateVolumePriceForVersion.mockResolvedValue({
      calculationStatus: BillingUsageCalculationStatus.OK,
      priceBookId: 'book-rental',
      priceVersionId: 'ver-rental',
      currency: 'EUR',
      tier: {
        id: 'tier-1',
        minVehicles: 1,
        maxVehicles: null,
        unitPriceCents: 1200,
        sortOrder: 0,
        status: 'CONFIGURED',
      },
      unitPriceCents: 1200,
      subtotalCents: 2400,
      totalCents: 2400,
    });
  });

  it('resolves Rental subscription item version before any default', async () => {
    prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
      id: 'item-rental',
      priceBookId: 'book-rental',
      priceVersionId: 'ver-rental',
    });

    const assignment = await service.resolvePriceAssignment('org-rental', { asOf });

    expect(assignment.source).toBe('SUBSCRIPTION_ITEM_VERSION');
    expect(assignment.priceBookId).toBe('book-rental');
    expect(assignment.priceVersionId).toBe('ver-rental');
    expect(assignment.legacyFallbackUsed).toBe(false);
    expect(pricebook.getPricingConfiguration).not.toHaveBeenCalled();
  });

  it('resolves Fleet price book via subscription item when version is unset', async () => {
    prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
      id: 'item-fleet',
      priceBookId: 'book-fleet',
      priceVersionId: null,
    });
    pricebook.findActiveVersion.mockResolvedValue({
      id: 'ver-fleet',
      status: BillingPriceVersionStatus.ACTIVE,
    });

    const assignment = await service.resolvePriceAssignment('org-fleet', { asOf });

    expect(assignment.source).toBe('SUBSCRIPTION_ITEM_PRICE_BOOK');
    expect(assignment.priceBookId).toBe('book-fleet');
    expect(assignment.priceVersionId).toBe('ver-fleet');
    expect(pricebook.findActiveVersion).toHaveBeenCalledWith('book-fleet', asOf);
  });

  it('uses different Rental and Fleet versions for different orgs', async () => {
    prisma.billingSubscriptionItem.findFirst.mockImplementation(
      ({ where }: { where: { organizationId: string } }) => {
        if (where.organizationId === 'org-rental') {
          return Promise.resolve({
            id: 'item-rental',
            priceBookId: 'book-rental',
            priceVersionId: 'ver-rental',
          });
        }
        return Promise.resolve({
          id: 'item-fleet',
          priceBookId: 'book-fleet',
          priceVersionId: 'ver-fleet',
        });
      },
    );
    prisma.billingPriceVersion.findUnique.mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === 'ver-rental') {
        return Promise.resolve({
          id: 'ver-rental',
          priceBookId: 'book-rental',
          status: BillingPriceVersionStatus.ACTIVE,
          effectiveFrom: null,
          effectiveTo: null,
        });
      }
      return Promise.resolve({
        id: 'ver-fleet',
        priceBookId: 'book-fleet',
        status: BillingPriceVersionStatus.ACTIVE,
        effectiveFrom: null,
        effectiveTo: null,
      });
    });

    const rental = await service.resolvePriceAssignment('org-rental', { asOf });
    const fleet = await service.resolvePriceAssignment('org-fleet', { asOf });

    expect(rental.priceVersionId).toBe('ver-rental');
    expect(fleet.priceVersionId).toBe('ver-fleet');
    expect(rental.priceBookId).not.toBe(fleet.priceBookId);
  });

  it('does not use global default for modern contracts without assignment', async () => {
    const assignment = await service.resolvePriceAssignment('org-rental', { asOf });

    expect(assignment.pricingErrorCode).toBe(
      BillingPricingErrorCode.BILLING_PRICE_NOT_ASSIGNED,
    );
    expect(assignment.priceVersionId).toBeNull();
    expect(pricebook.getPricingConfiguration).not.toHaveBeenCalled();
  });

  it('returns BILLING_PRICE_VERSION_INVALID when no active version exists', async () => {
    prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
      id: 'item-fleet',
      priceBookId: 'book-fleet',
      priceVersionId: null,
    });
    pricebook.findActiveVersion.mockResolvedValue(null);

    const assignment = await service.resolvePriceAssignment('org-fleet', { asOf });

    expect(assignment.pricingErrorCode).toBe(
      BillingPricingErrorCode.BILLING_PRICE_VERSION_INVALID,
    );
    expect(assignment.priceVersionId).toBeNull();
  });

  it('rejects archived version for new pricing unless historical read is allowed', async () => {
    prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
      id: 'item-old',
      priceBookId: 'book-rental',
      priceVersionId: 'ver-archived',
    });
    prisma.billingPriceVersion.findUnique.mockResolvedValue({
      id: 'ver-archived',
      priceBookId: 'book-rental',
      status: BillingPriceVersionStatus.ARCHIVED,
      effectiveFrom: new Date('2025-01-01'),
      effectiveTo: new Date('2025-12-31'),
    });

    const blocked = await service.resolvePriceAssignment('org-rental', { asOf });
    expect(blocked.pricingErrorCode).toBe(
      BillingPricingErrorCode.BILLING_PRICE_VERSION_INVALID,
    );

    const historical = await service.resolvePriceAssignment('org-rental', {
      asOf: new Date('2025-06-01'),
      allowArchivedVersion: true,
    });
    expect(historical.priceVersionId).toBe('ver-archived');
    expect(historical.source).toBe('SUBSCRIPTION_ITEM_VERSION');
  });

  it('allows legacy default fallback only for marked legacy data', async () => {
    prisma.billingOrganizationPriceOverride.findFirst.mockResolvedValue({
      id: 'override-1',
      reason: 'VIP [legacy-backfill:documented]',
      status: BillingOrgPriceOverrideStatus.ACTIVE,
    });
    pricebook.getPricingConfiguration.mockResolvedValue({
      configured: true,
      priceBook: { id: 'book-default', currency: 'EUR' },
      activeVersion: { id: 'ver-default', tiers: [] },
    });

    const assignment = await service.resolvePriceAssignment('org-rental', { asOf });

    expect(assignment.source).toBe('LEGACY_MARKED_FALLBACK_DEFAULT');
    expect(assignment.legacyFallbackUsed).toBe(true);
    expect(assignment.pricingErrorCode).toBe(
      BillingPricingErrorCode.BILLING_LEGACY_FALLBACK_USED,
    );
    expect(assignment.priceBookId).toBe('book-default');
  });

  it('scopes subscription item lookup to organizationId (cross-tenant guard)', async () => {
    prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
      id: 'item-rental',
      priceBookId: 'book-rental',
      priceVersionId: 'ver-rental',
    });

    await service.resolvePriceAssignment('org-rental', { asOf });

    expect(prisma.billingSubscriptionItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-rental' }),
      }),
    );
    expect(prisma.billingSubscription.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-rental' },
      }),
    );
  });

  it('resolveItemPricingForOrganization uses assigned version, not global default', async () => {
    prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
      id: 'item-rental',
      priceBookId: 'book-rental',
      priceVersionId: 'ver-rental',
    });

    const pricing = await service.resolveItemPricingForOrganization({
      organizationId: 'org-rental',
      billableQuantity: 2,
      asOf,
    });

    expect(priceResolution.calculateVolumePriceForVersion).toHaveBeenCalledWith(
      'ver-rental',
      2,
      expect.objectContaining({ priceBookId: 'book-rental' }),
    );
    expect(pricing.priceVersionId).toBe('ver-rental');
    expect(pricing.legacyFallbackUsed).toBe(false);
  });

  describe('previewFinancialChange (SUB-P2-PR-032)', () => {
    const subtotalDiscount = (percentBps: number): ResolvedDiscount => ({
      id: `disc-${percentBps}`,
      source: 'BILLING_DISCOUNT',
      applicationPhase: 'SUBTOTAL',
      kind: DiscountKind.PERCENTAGE,
      percentBps,
      fixedAmountCents: null,
      currency: 'EUR',
      customUnitPriceCents: null,
      customMonthlyMinimumCents: null,
      subscriptionItemId: null,
      priceBookId: null,
      priceVersionId: null,
      reason: 'test',
      validFrom: new Date('2020-01-01'),
      validTo: null,
      sortOrder: 0,
    });

    beforeEach(() => {
      prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
        id: 'item-rental',
        priceBookId: 'book-rental',
        priceVersionId: 'ver-rental',
      });
    });

    it('returns read-only preview with discount and price deltas (no provider writes)', async () => {
      priceResolution.calculateVolumePriceForVersion
        .mockResolvedValueOnce({
          calculationStatus: BillingUsageCalculationStatus.OK,
          priceBookId: 'book-rental',
          priceVersionId: 'ver-rental',
          currency: 'EUR',
          unitPriceCents: 1000,
          subtotalCents: 2000,
          totalCents: 2000,
        })
        .mockResolvedValueOnce({
          calculationStatus: BillingUsageCalculationStatus.OK,
          priceBookId: 'book-rental',
          priceVersionId: 'ver-rental',
          currency: 'EUR',
          unitPriceCents: 1000,
          subtotalCents: 2000,
          totalCents: 2000,
        });

      const preview = await service.previewFinancialChange({
        organizationId: 'org-rental',
        billableQuantity: 2,
        currentDiscounts: [],
        proposedDiscounts: [subtotalDiscount(1000)],
        asOf,
      });

      expect(preview.mutating).toBe(false);
      expect(preview.providerWrites).toBe('NONE');
      expect(preview.financialActivation).toBe('NONE');
      expect(preview.available).toBe(true);
      expect(preview.current.amountAfterDiscountCents).toBe(2000);
      expect(preview.proposed.amountAfterDiscountCents).toBe(1800);
      expect(preview.delta.amountAfterDiscountCents).toBe(-200);
      expect(preview.proposed.totalDiscountCents).toBe(200);
    });

    it('reflects proposed contract price version in deltas', async () => {
      prisma.billingPriceVersion.findUnique.mockImplementation(
        ({ where }: { where: { id: string } }) => {
          if (where.id === 'ver-proposed') {
            return Promise.resolve({
              id: 'ver-proposed',
              priceBookId: 'book-rental',
              status: BillingPriceVersionStatus.ACTIVE,
              effectiveFrom: null,
              effectiveTo: null,
            });
          }
          return Promise.resolve({
            id: 'ver-rental',
            priceBookId: 'book-rental',
            status: BillingPriceVersionStatus.ACTIVE,
            effectiveFrom: null,
            effectiveTo: null,
          });
        },
      );

      priceResolution.calculateVolumePriceForVersion
        .mockResolvedValueOnce({
          calculationStatus: BillingUsageCalculationStatus.OK,
          priceBookId: 'book-rental',
          priceVersionId: 'ver-rental',
          currency: 'EUR',
          unitPriceCents: 1000,
          subtotalCents: 2000,
          totalCents: 2000,
        })
        .mockResolvedValueOnce({
          calculationStatus: BillingUsageCalculationStatus.OK,
          priceBookId: 'book-rental',
          priceVersionId: 'ver-proposed',
          currency: 'EUR',
          unitPriceCents: 1500,
          subtotalCents: 3000,
          totalCents: 3000,
        });

      const preview = await service.previewFinancialChange({
        organizationId: 'org-rental',
        billableQuantity: 2,
        proposedContract: { priceVersionId: 'ver-proposed' },
        asOf,
      });

      expect(preview.proposed.priceVersionId).toBe('ver-proposed');
      expect(preview.delta.baseAmountCents).toBe(1000);
      expect(preview.delta.unitPriceCents).toBe(500);
    });

    it('degrades gracefully when pricing is unavailable', async () => {
      prisma.billingSubscriptionItem.findFirst.mockResolvedValue(null);

      const preview = await service.previewFinancialChange({
        organizationId: 'org-rental',
        billableQuantity: 2,
        asOf,
      });

      expect(preview.available).toBe(false);
      expect(preview.warnings).toContain('FINANCIAL_PREVIEW_UNAVAILABLE');
      expect(preview.mutating).toBe(false);
      expect(preview.current.amountAfterDiscountCents).toBeNull();
    });
  });

  describe('PRICEBOOK_RESOLVER_V2 (SUB-P2-PR-033)', () => {
    const historicalAsOf = new Date('2026-07-01T10:00:00.000Z');

    const historicalBaseItem = {
      id: 'ended-later',
      subscriptionId: 'sub-org-rental',
      organizationId: 'org-rental',
      priceBookId: 'book-hist',
      priceVersionId: 'ver-hist',
      createdAt: new Date('2026-06-01T00:00:00.000Z'),
      validFrom: new Date('2020-01-01'),
      validTo: new Date('2026-07-01T12:00:00.000Z'),
      subscription: {
        createdAt: new Date('2026-06-01T00:00:00.000Z'),
        startedAt: null,
        endedAt: new Date('2026-07-01T12:00:00.000Z'),
      },
    };

    beforeEach(() => {
      process.env.PRICEBOOK_RESOLVER_V2 = 'true';
      prisma.billingSubscriptionItem.findMany.mockResolvedValue([historicalBaseItem]);
      prisma.billingSubscription.findFirst.mockImplementation(
        ({ where }: { where: { organizationId?: string; id?: string } }) => {
          const organizationId = where.organizationId ?? 'org-rental';
          const id = where.id ?? `sub-${organizationId}`;
          return Promise.resolve({
            id,
            organizationId,
            priceBookId: null,
            priceVersionId: null,
          });
        },
      );
      prisma.billingPriceVersion.findUnique.mockImplementation(
        ({ where }: { where: { id: string } }) => {
          if (where.id === 'ver-hist') {
            return Promise.resolve({
              id: 'ver-hist',
              priceBookId: 'book-hist',
              status: BillingPriceVersionStatus.ACTIVE,
              effectiveFrom: new Date('2026-01-01'),
              effectiveTo: null,
            });
          }
          return Promise.resolve(null);
        },
      );
    });

    afterEach(() => {
      delete process.env.PRICEBOOK_RESOLVER_V2;
    });

    it('matches billable-vehicle as-of base item (historical item, not current ACTIVE row)', async () => {
      prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
        id: 'item-current-active',
        priceBookId: 'book-current',
        priceVersionId: 'ver-current',
      });

      const assignment = await service.resolvePriceAssignment('org-rental', {
        asOf: historicalAsOf,
      });

      expect(prisma.billingSubscriptionItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ organizationId: 'org-rental' }),
        }),
      );
      expect(prisma.billingSubscriptionItem.findFirst).not.toHaveBeenCalled();
      expect(assignment.source).toBe('SUBSCRIPTION_ITEM_VERSION');
      expect(assignment.priceVersionId).toBe('ver-hist');
      expect(assignment.subscriptionItemId).toBe('ended-later');
    });

    it('scopes as-of resolution to organizationId (org override cannot bypass tenant)', async () => {
      prisma.billingOrganizationPriceOverride.findFirst.mockImplementation(
        ({ where }: { where: { organizationId: string } }) => {
          if (where.organizationId === 'org-other') {
            return Promise.resolve({
              id: 'override-other',
              reason: 'VIP [legacy-backfill:documented]',
              status: BillingOrgPriceOverrideStatus.ACTIVE,
            });
          }
          return Promise.resolve(null);
        },
      );
      pricebook.getPricingConfiguration.mockResolvedValue({
        configured: true,
        priceBook: { id: 'book-default', currency: 'EUR' },
        activeVersion: { id: 'ver-default', tiers: [] },
      });

      const assignment = await service.resolvePriceAssignment('org-rental', {
        asOf: historicalAsOf,
      });

      expect(assignment.priceVersionId).toBe('ver-hist');
      expect(assignment.source).not.toBe('LEGACY_MARKED_FALLBACK_DEFAULT');
      expect(prisma.billingOrganizationPriceOverride.findFirst).not.toHaveBeenCalledWith(
        expect.objectContaining({ where: { organizationId: 'org-other' } }),
      );
    });
  });

  it('second resolution for same org remains idempotent', async () => {
    prisma.billingSubscriptionItem.findFirst.mockResolvedValue({
      id: 'item-rental',
      priceBookId: 'book-rental',
      priceVersionId: 'ver-rental',
    });

    const first = await service.resolvePriceAssignment('org-rental', { asOf });
    const second = await service.resolvePriceAssignment('org-rental', { asOf });

    expect(second).toEqual(first);
  });
});
