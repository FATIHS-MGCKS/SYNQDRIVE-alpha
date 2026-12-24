import { ForbiddenException } from '@nestjs/common';
import { BillingEntitlementAccessStatus } from './domain/billing-entitlements';
import { SubscriptionStatus } from './domain/billing-domain.types';
import {
  assertCommercialReadStateOrganizationBinding,
  CommercialReadStateService,
  COMMERCIAL_READ_STATE_ORG_MISMATCH_CODE,
} from './commercial-read-state.service';

describe('CommercialReadStateService (SUB-P2-PR-040)', () => {
  const orgA = 'org-a';
  const orgB = 'org-b';
  const subId = 'sub-a';

  const entitlementSnapshot = {
    organizationId: orgA,
    baseProduct: 'RENTAL' as const,
    addonKeys: [],
    activeAddonKeys: [],
    status: BillingEntitlementAccessStatus.ACTIVE,
    subscriptionStatus: SubscriptionStatus.ACTIVE,
    active: true,
    validFrom: null,
    validTo: null,
    limits: { maxVehicles: null, maxUsers: null, maxStations: null, features: [] },
    source: 'BILLING_CONTRACT' as const,
    lastUpdatedAt: '2026-01-01T00:00:00.000Z',
    resolvedAt: '2026-01-01T00:00:00.000Z',
    addons: [],
    gracePeriodEndsAt: null,
    inGracePeriod: false,
    trialEndsAt: null,
    inCommercialTrial: false,
    scheduledCancelAt: null,
  };

  const build = () => {
    const prisma = {
      billingSubscription: {
        findFirst: jest.fn().mockResolvedValue({
          id: subId,
          organizationId: orgA,
        }),
      },
    };
    const entitlementResolver = {
      resolve: jest.fn().mockResolvedValue(entitlementSnapshot),
    };
    const subscriptionResolver = {
      resolveContract: jest.fn().mockResolvedValue({
        organizationId: orgA,
        subscriptionId: subId,
        status: SubscriptionStatus.ACTIVE,
        cancelAtPeriodEnd: false,
        currentPeriod: {
          start: new Date('2026-01-01T00:00:00.000Z'),
          end: new Date('2026-02-01T00:00:00.000Z'),
        },
        priceBookId: null,
        priceVersionId: null,
        stripeSubscriptionId: null,
        stripeCustomerId: null,
        items: [],
        resolvedAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    };
    const quantityResolver = {
      resolveQuantity: jest.fn().mockResolvedValue({
        organizationId: orgA,
        billableVehicleCount: 2,
      }),
    };
    const lifecycle = {
      getContractState: jest.fn().mockResolvedValue({
        lockVersion: 3,
        subscription: { organizationId: orgA },
      }),
    };
    const graceState = {
      resolveSnapshot: jest.fn().mockResolvedValue({
        organizationId: orgA,
        billingSubscriptionId: subId,
        active: true,
        phase: 'IN_GRACE',
        graceAnchorAt: '2026-01-01T00:00:00.000Z',
        gracePeriodEndsAt: '2026-01-08T00:00:00.000Z',
        calendarDayOffset: 1,
        productiveSuspensionDue: false,
        inProductiveGrace: true,
        standardGraceCalendarDays: 7,
      }),
    };

    const service = new CommercialReadStateService(
      prisma as never,
      entitlementResolver as never,
      subscriptionResolver as never,
      quantityResolver as never,
      lifecycle as never,
      graceState as never,
    );

    return {
      service,
      prisma,
      entitlementResolver,
      subscriptionResolver,
      graceState,
      lifecycle,
    };
  };

  it('returns unified entitlement, contract, and dunning snapshots (CAT-03 read-only)', async () => {
    const { service } = build();
    const result = await service.resolve(orgA);

    expect(result.organizationId).toBe(orgA);
    expect(result.mutating).toBe(false);
    expect(result.financialActivation).toBe('NONE');
    expect(result.providerWrites).toBe('NONE');
    expect(result.entitlement?.status).toBe(BillingEntitlementAccessStatus.ACTIVE);
    expect(result.entitlement?.activeAddonKeys).toEqual([]);
    expect(result.contract?.subscriptionId).toBe(subId);
    expect(result.contract?.lockVersion).toBe(3);
    expect(result.dunning?.phase).toBe('IN_GRACE');
    expect(result.dunning?.productiveSuspensionDue).toBe(false);
  });

  it('scopes prisma subscription lookup to the requested organization', async () => {
    const { service, prisma } = build();
    await service.resolve(orgA);
    expect(prisma.billingSubscription.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: orgA },
      }),
    );
  });

  it('rejects cross-tenant dunning snapshot binding', async () => {
    const ctx = build();
    ctx.graceState.resolveSnapshot.mockResolvedValue({
      organizationId: orgB,
      billingSubscriptionId: subId,
      active: true,
      phase: 'IN_GRACE',
      graceAnchorAt: null,
      gracePeriodEndsAt: null,
      calendarDayOffset: null,
      productiveSuspensionDue: false,
      inProductiveGrace: true,
      standardGraceCalendarDays: 7,
    });

    await expect(ctx.service.resolve(orgA)).rejects.toMatchObject({
      response: { code: COMMERCIAL_READ_STATE_ORG_MISMATCH_CODE },
    });
  });

  it('assertCommercialReadStateOrganizationBinding throws ForbiddenException on mismatch', () => {
    expect(() =>
      assertCommercialReadStateOrganizationBinding(orgA, orgB),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertCommercialReadStateOrganizationBinding(orgA, orgA),
    ).not.toThrow();
  });
});