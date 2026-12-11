import { BillingPriceVersionStatus, BillingTierMode } from '@prisma/client';
import { PricebookService } from './pricebook.service';

describe('PricebookService mutation delegation', () => {
  let prisma: any;
  let mutations: any;
  let svc: PricebookService;

  beforeEach(() => {
    prisma = {
      billingPriceVersion: { findUnique: jest.fn() },
    };
    mutations = {
      saveDraftVersion: jest.fn(),
      patchDraftVersionLegacy: jest.fn(),
      replaceDraftTiersLegacy: jest.fn(),
      publishVersion: jest.fn(),
      archiveDraftVersion: jest.fn(),
      duplicatePublishedAsDraft: jest.fn(),
      createPriceBook: jest.fn(),
      createDraftVersion: jest.fn(),
    };
    svc = new PricebookService(prisma, mutations);
  });

  it('delegates legacy tiers with an explicit revision', async () => {
    mutations.replaceDraftTiersLegacy.mockResolvedValue({ id: 'v1', lockVersion: 4 });
    await expect(
      svc.replaceDraftTiers(
        'v1',
        3,
        [{ minVehicles: 1, maxVehicles: 10, unitPriceCents: 100 }],
        'actor',
      ),
    ).resolves.toEqual({ id: 'v1', lockVersion: 4 });
    expect(mutations.replaceDraftTiersLegacy).toHaveBeenCalledWith(
      'v1',
      3,
      [{ minVehicles: 1, maxVehicles: 10, unitPriceCents: 100 }],
      'actor',
    );
  });

  it('delegates composite SaveDraft unchanged', async () => {
    const input = {
      lockVersion: 2,
      versionLabel: 'v3',
      effectiveFrom: null,
      tierMode: BillingTierMode.VOLUME,
      tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 500 }],
    };
    mutations.saveDraftVersion.mockResolvedValue({ id: 'v1', lockVersion: 3 });
    await svc.saveDraftVersion('v1', input, 'actor');
    expect(mutations.saveDraftVersion).toHaveBeenCalledWith('v1', input, 'actor');
  });

  it('delegates publish to the pinned-session authority', async () => {
    mutations.publishVersion.mockResolvedValue({ id: 'v1', status: 'ACTIVE' });
    const effectiveFrom = new Date('2026-12-10T00:00:00.000Z');
    await svc.publishVersion('v1', 'actor', effectiveFrom, false);
    expect(mutations.publishVersion).toHaveBeenCalledWith('v1', {
      actorUserId: 'actor',
      effectiveFrom,
      allowUnpriced: false,
    });
  });

  it('delegates duplicate without mutating the source', async () => {
    mutations.duplicatePublishedAsDraft.mockResolvedValue({ id: 'copy', lockVersion: 0 });
    await expect(svc.duplicatePublishedAsDraft('v1', 'actor')).resolves.toEqual({
      id: 'copy',
      lockVersion: 0,
    });
  });
});

describe('PricebookService simulation and usage', () => {
  let prisma: any;
  let svc: PricebookService;

  beforeEach(() => {
    prisma = {
      billingPriceVersion: {
        findUnique: jest.fn(),
      },
      billingSubscription: {
        count: jest.fn(),
      },
      billingSubscriptionItem: {
        count: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };
    svc = new PricebookService(prisma, {} as any);
  });

  it('returns usage counts for a version', async () => {
    prisma.billingPriceVersion.findUnique.mockResolvedValue({
      id: 'v1',
      status: BillingPriceVersionStatus.DRAFT,
      publishedAt: null,
    });
    prisma.billingSubscription.count.mockResolvedValue(2);
    prisma.billingSubscriptionItem.count.mockResolvedValue(3);
    prisma.$queryRaw.mockResolvedValue([{ reference_count: BigInt(3) }]);

    await expect(svc.getVersionUsage('v1')).resolves.toEqual({
      priceVersionId: 'v1',
      subscriptions: 2,
      subscriptionItems: 3,
      total: 5,
      deletion: {
        eligible: false,
        commercialReferences: 3,
        reason: 'COMMERCIAL_REFERENCES_PRESENT',
      },
    });
  });

  it('marks editable drafts without commercial references as deletion-eligible', async () => {
    prisma.billingPriceVersion.findUnique.mockResolvedValue({
      id: 'v2',
      status: BillingPriceVersionStatus.DRAFT,
      publishedAt: null,
    });
    prisma.billingSubscription.count.mockResolvedValue(0);
    prisma.billingSubscriptionItem.count.mockResolvedValue(0);
    prisma.$queryRaw.mockResolvedValue([{ reference_count: BigInt(0) }]);

    await expect(svc.getVersionUsage('v2')).resolves.toMatchObject({
      deletion: {
        eligible: true,
        commercialReferences: 0,
        reason: null,
      },
    });
  });

  it('simulates graduated pricing with discount and tax', async () => {
    prisma.billingPriceVersion.findUnique.mockResolvedValue({
      id: 'v1',
      tierMode: BillingTierMode.GRADUATED,
      priceBook: { currency: 'EUR' },
      tiers: [
        { id: 't1', minVehicles: 1, maxVehicles: 5, unitPriceCents: 1000, sortOrder: 0 },
        { id: 't2', minVehicles: 6, maxVehicles: null, unitPriceCents: 800, sortOrder: 1 },
      ],
    });

    const result = await svc.simulatePriceVersion('v1', {
      vehicleCount: 7,
      discountPercentBps: 1000,
      taxRateBps: 1900,
    });

    expect(result.baseAmountCents).toBe(6600);
    expect(result.discountCents).toBe(660);
    expect(result.netCents).toBe(5940);
    expect(result.taxCents).toBe(1129);
    expect(result.grossCents).toBe(7069);
    expect(result.tierLines.length).toBeGreaterThan(0);
  });
});
