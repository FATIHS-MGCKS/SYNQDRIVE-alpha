import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BillingDiscountStatus, BillingDiscountType, BillingStatus } from '@prisma/client';
import { DiscountStackingPolicyErrorCode } from './discount-calculator';
import { DiscountLifecycleService } from './discount-lifecycle.service';
import {
  BillingSubscriptionAdminService,
  MasterSubscriptionAdminErrorCode,
} from './billing-subscription-admin.service';
import { BillingCommandErrorCode } from './domain/billing-command';
import { SubscriptionLifecycleErrorCode } from './domain/subscription-lifecycle';
import { SubscriptionStatus } from './domain/billing-domain.types';

describe('BillingSubscriptionAdminService', () => {
  const orgId = 'org-1';
  const otherOrgId = 'org-other';
  const subId = 'sub-1';
  const priceVersionId = 'ver-active';

  let subscription: any;

  const prisma: any = {
    organization: {
      findUnique: jest.fn(async ({ where }: any) =>
        where.id === orgId ? { id: orgId } : null,
      ),
    },
    billingSubscription: {
      findFirst: jest.fn(async () => (subscription ? { ...subscription } : null)),
    },
    billingSubscriptionItem: {
      findFirst: jest.fn(async () => null),
    },
    billingPriceVersion: {
      findUnique: jest.fn(async () => null),
    },
    billingBillableVehicleAssignment: {
      findMany: jest.fn(async () => []),
    },
    billingDiscount: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(async () => []),
      update: jest.fn(),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
  };

  const lifecycle = {
    createDraft: jest.fn(),
    getContractState: jest.fn(),
    getContractHistory: jest.fn(),
    assignRental: jest.fn(),
    assignFleet: jest.fn(),
    startTrial: jest.fn(),
    changeBillingAnchor: jest.fn(),
    activate: jest.fn(),
    pause: jest.fn(),
    reactivate: jest.fn(),
    scheduleCancelAtPeriodEnd: jest.fn(),
    revokeCancellation: jest.fn(),
    scheduleTariffChange: jest.fn(),
    schedulePriceVersionChange: jest.fn(),
  };

  const pricePreview = {
    preview: jest.fn(async () => ({
      tariff: { productKey: 'RENTAL', priceBookId: 'book-1' },
      priceVersion: { id: priceVersionId, versionLabel: 'v1' },
      vehicleCount: 3,
      unitPriceCents: 1000,
      baseAmountCents: 3000,
      amountAfterDiscountCents: 2700,
      discounts: [],
      warnings: [],
    })),
  };

  const usageSnapshots = {
    preview: jest.fn(async () => ({
      calculatedQuantity: 3,
      subtotalCents: 3000,
      amountAfterDiscountCents: 2700,
      discounts: [],
      proration: { lines: [] },
      warnings: [],
    })),
  };

  const periodResolver = {
    resolveForOrganization: jest.fn(async () => ({
      periodStart: new Date('2026-07-01T00:00:00.000Z'),
      periodEnd: new Date('2026-08-01T00:00:00.000Z'),
    })),
  };

  const commands = {
    execute: jest.fn(),
  };

  const priceVersionAssignability = {
    assertPriceVersionAssignable: jest.fn(async (id: string) => ({
      id,
      priceBookId: 'book-1',
    })),
  };

  const priceAssignment = {
    revalidateAssignable: jest.fn(),
    persistItemAndSubscriptionPricePointers: jest.fn(),
    enqueueSubscriptionChanged: jest.fn(),
  };

  const discountLifecycle = {
    isPersistedLifecycleEnabled: jest.fn(() => false),
    listCommercialConditionHistory: jest.fn(),
    getDiscountLifecycleState: jest.fn(),
    assertSubscriptionItemInScope: jest.fn(),
    enforceStackingPolicyBeforeDiscountCreate: jest.fn(),
    createDiscountInTransaction: jest.fn(),
  };

  const financialSide = {
    priceBookId: 'book-1',
    priceVersionId: priceVersionId,
    currency: 'EUR',
    unitPriceCents: 1000,
    baseAmountCents: 3000,
    totalDiscountCents: 300,
    amountAfterDiscountCents: 2700,
    appliedDiscounts: [],
    calculationStatus: 'OK',
    pricingErrorCode: null,
    priceResolutionSource: 'SUBSCRIPTION_ITEM_VERSION',
  };

  const pricingResolver = {
    previewFinancialChange: jest.fn(async () => ({
      organizationId: orgId,
      mutating: false,
      providerWrites: 'NONE',
      financialActivation: 'NONE',
      available: true,
      resolvedAt: new Date().toISOString(),
      warnings: [],
      current: financialSide,
      proposed: { ...financialSide, priceVersionId: 'ver-next', baseAmountCents: 3300, amountAfterDiscountCents: 3000 },
      delta: {
        baseAmountCents: 300,
        totalDiscountCents: null,
        amountAfterDiscountCents: 300,
        unitPriceCents: null,
      },
    })),
  };

  const discountResolver = {
    resolveDiscounts: jest.fn(async () => []),
  };

  const quantityResolver = {
    resolveQuantity: jest.fn(async () => ({
      organizationId: orgId,
      asOf: new Date(),
      connectedVehicleCount: 3,
      billableVehicleCount: 3,
      billableVehicleIds: [],
      excludedVehicleIds: [],
    })),
  };

  const lifecycleWithTx = {
    ...lifecycle,
    getContractStateInTransaction: jest.fn(),
  };

  let service: BillingSubscriptionAdminService;

  beforeEach(() => {
    jest.clearAllMocks();
    subscription = {
      id: subId,
      organizationId: orgId,
      status: BillingStatus.ACTIVE,
      lockVersion: 1,
    };

    service = new BillingSubscriptionAdminService(
      prisma as never,
      commands as never,
      lifecycleWithTx as never,
      pricePreview as never,
      usageSnapshots as never,
      periodResolver as never,
      priceVersionAssignability as never,
      priceAssignment as never,
      discountLifecycle as never,
      pricingResolver as never,
      discountResolver as never,
      quantityResolver as never,
    );
  });

  const actor = (overrides: Record<string, unknown> = {}) => ({
    actorUserId: 'master-1',
    idempotencyKey: 'idem-1',
    lockVersion: 1,
    ...overrides,
  });

  it('rejects unknown organizations', async () => {
    await expect(service.getContract(otherOrgId)).rejects.toMatchObject({
      response: { code: MasterSubscriptionAdminErrorCode.ORGANIZATION_NOT_FOUND },
    });
  });

  it('delegates mutating operations to billing command service', async () => {
    const wrapped = {
      created: true,
      replayed: false,
      commandId: 'cmd-1',
      result: { organizationId: orgId, contract: { domainStatus: SubscriptionStatus.DRAFT } },
    };
    commands.execute.mockResolvedValue(wrapped);
    lifecycle.createDraft.mockResolvedValue({
      subscription: { id: subId },
      domainStatus: SubscriptionStatus.DRAFT,
    });

    const response = await service.createDraft(orgId, actor(), 'EUR');
    expect(response).toBe(wrapped);
    expect(commands.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        actor: actor(),
        payload: { currency: 'EUR', lockVersion: 1 },
      }),
    );
  });

  it('propagates command idempotency payload mismatch', async () => {
    commands.execute.mockRejectedValue(
      new ConflictException({
        code: BillingCommandErrorCode.IDEMPOTENCY_PAYLOAD_MISMATCH,
      }),
    );

    await expect(
      service.activate(orgId, actor(), { priceVersionId }),
    ).rejects.toMatchObject({
      response: { code: BillingCommandErrorCode.IDEMPOTENCY_PAYLOAD_MISMATCH },
    });
  });

  it('propagates optimistic lock conflicts from lifecycle', async () => {
    commands.execute.mockImplementation(async ({ handler }) => {
      try {
        await handler();
      } catch (error) {
        throw error;
      }
    });
    lifecycle.pause.mockRejectedValue(
      new ConflictException({
        code: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED,
      }),
    );

    await expect(service.pause(orgId, actor({ lockVersion: 0 }))).rejects.toMatchObject({
      response: { code: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED },
    });
  });

  it('rejects subscription lookup for foreign organization context', async () => {
    subscription = { ...subscription, organizationId: otherOrgId };
    commands.execute.mockImplementation(async ({ handler }) => handler());

    await expect(service.activate(orgId, actor(), { priceVersionId })).rejects.toMatchObject({
      response: { code: MasterSubscriptionAdminErrorCode.SUBSCRIPTION_NOT_FOUND },
    });
  });

  it('preview is non-mutating and does not invoke command service', async () => {
    prisma.billingPriceVersion.findUnique.mockResolvedValue({
      id: 'ver-next',
      status: 'ACTIVE',
      priceBookId: 'book-1',
      priceBook: { id: 'book-1', productKey: 'FLEET' },
    });

    const preview = await service.previewChanges(orgId, {
      productKey: 'FLEET',
      priceVersionId: 'ver-next',
    });

    expect(preview.mutating).toBe(false);
    expect(preview.providerWrites).toBe('NONE');
    expect(preview.financialActivation).toBe('NONE');
    expect(preview.financial?.available).toBe(true);
    expect(pricingResolver.previewFinancialChange).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        proposedContract: { priceVersionId: 'ver-next', priceBookId: 'book-1' },
      }),
    );
    expect(commands.execute).not.toHaveBeenCalled();
    expect(lifecycle.createDraft).not.toHaveBeenCalled();
    expect(lifecycle.activate).not.toHaveBeenCalled();
  });

  it('preview loads org-scoped discounts and maps proposed discount for financial preview', async () => {
    await service.previewChanges(orgId, {
      proposedDiscount: {
        discountType: 'PERCENTAGE',
        percentBps: 1000,
        validFrom: '2026-01-01T00:00:00.000Z',
        reason: 'Partner',
      },
    });

    expect(discountResolver.resolveDiscounts).toHaveBeenCalledWith(
      orgId,
      expect.objectContaining({ asOf: expect.any(Date) }),
    );
    expect(pricingResolver.previewFinancialChange).toHaveBeenCalledWith(
      expect.objectContaining({
        proposedDiscounts: expect.arrayContaining([
          expect.objectContaining({ id: 'preview:proposed-discount', percentBps: 1000 }),
        ]),
      }),
    );
  });

  it('returns null contract when organization has no open subscription', async () => {
    subscription = null;
    const result = await service.getContract(orgId);
    expect(result).toEqual({
      organizationId: orgId,
      subscription: null,
      contract: null,
    });
  });

  it('delegates change history to lifecycle service', async () => {
    lifecycle.getContractHistory.mockResolvedValue({ items: [], auditEntries: [] });
    await service.getChangeHistory(orgId);
    expect(lifecycle.getContractHistory).toHaveBeenCalledWith(orgId);
  });

  it('rejects second overlapping discount on Master addDiscount when lifecycle flag is off (SUB-P2-PR-031)', async () => {
    const realLifecycle = new DiscountLifecycleService({} as never);
    discountLifecycle.isPersistedLifecycleEnabled.mockReturnValue(false);
    discountLifecycle.assertSubscriptionItemInScope = jest
      .fn()
      .mockImplementation((tx, subscriptionId, subscriptionItemId) =>
        realLifecycle.assertSubscriptionItemInScope(tx as never, subscriptionId, subscriptionItemId),
      );
    discountLifecycle.enforceStackingPolicyBeforeDiscountCreate = jest
      .fn()
      .mockImplementation((tx, input) =>
        realLifecycle.enforceStackingPolicyBeforeDiscountCreate(tx as never, input),
      );
    prisma.billingDiscount.findMany.mockResolvedValue([
      { id: 'prior', status: BillingDiscountStatus.ACTIVE, subscriptionItemId: null },
    ]);
    commands.execute.mockImplementation(async (input: { handlerInTransaction: (tx: unknown) => unknown }) =>
      input.handlerInTransaction(prisma),
    );

    await expect(
      service.addDiscount(orgId, actor(), {
        discountType: BillingDiscountType.PERCENTAGE,
        percentBps: 5000,
        validFrom: new Date('2026-01-01'),
      }),
    ).rejects.toMatchObject({
      response: { code: DiscountStackingPolicyErrorCode.STACKING_MUTATION_DENIED },
    });
    expect(prisma.billingDiscount.create).not.toHaveBeenCalled();
  });
});
