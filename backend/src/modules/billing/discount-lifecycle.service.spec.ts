import { BadRequestException } from '@nestjs/common';
import {
  BillingCommercialConditionEventType,
  BillingDiscountStatus,
  BillingDiscountType,
} from '@prisma/client';
import { DiscountProjectionCommandRejectCode } from './domain/discount-projection-command';
import { DiscountStackingPolicyErrorCode } from './discount-calculator';
import { DiscountLifecycleService } from './discount-lifecycle.service';
import { buildDiscountProjectionCommand } from './domain/discount-projection-command';

const ORG_ID = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
const SUB_ID = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
const DISCOUNT_ID = 'c3d4e5f6-a7b8-4901-c234-567890abcdef';

function baseDiscount(overrides: Record<string, unknown> = {}) {
  return {
    id: DISCOUNT_ID,
    subscriptionId: SUB_ID,
    subscriptionItemId: null,
    discountType: BillingDiscountType.PERCENTAGE,
    percentBps: 10000,
    fixedAmountCents: null,
    currency: 'EUR',
    validFrom: new Date('2026-01-01T00:00:00.000Z'),
    validTo: new Date('2026-12-31T23:59:59.000Z'),
    reason: null,
    status: BillingDiscountStatus.ACTIVE,
    expiredAt: null,
    lastProjectionRevision: 0,
    commercialBlockActive: false,
    commercialBlockReason: null,
    failSafeBlockCharges: true,
    stripeMode: null,
    stripeCouponId: null,
    stripePromotionCodeId: null,
    createdByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('DiscountLifecycleService (SUB-P2-PR-030)', () => {
  const service = new DiscountLifecycleService({} as never);

  afterEach(() => {
    delete process.env.DISCOUNT_LIFECYCLE_PERSISTED;
    delete process.env.DISCOUNT_PROJECTION_COMMAND_EMIT;
    delete process.env.BILLING_COMMERCIAL_BLOCK;
  });

  it('defaults DISCOUNT_LIFECYCLE_PERSISTED to off', () => {
    expect(service.isPersistedLifecycleEnabled()).toBe(false);
    process.env.DISCOUNT_LIFECYCLE_PERSISTED = 'true';
    expect(service.isPersistedLifecycleEnabled()).toBe(true);
  });

  it('rejects subscriptionItemId outside subscription scope (SUB-F-018)', async () => {
    const tx = {
      billingSubscriptionItem: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      service.assertSubscriptionItemInScope(tx as never, SUB_ID, 'foreign-item'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns CROSS_TENANT_SCOPE_VIOLATION when command org mismatches loaded subscription org (IR-029-R3)', async () => {
    const command = buildDiscountProjectionCommand({
      operation: 'ATTACH',
      idempotencyKey: 'idem-cross-tenant',
      revision: 1,
      billingDiscountId: DISCOUNT_ID,
      billingSubscriptionId: SUB_ID,
      organizationId: ORG_ID,
      percentOff: 100,
      currency: 'EUR',
      failSafeBlockCharges: true,
    });

    const tx = {
      billingDomainEventOutbox: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };

    const result = await service.emitProjectionWithTenantBinding(tx as never, {
      command,
      loadedOrganizationId: 'other-org-id-00000000-0000-0000-0000-000000000099',
      loadedBillingSubscriptionId: SUB_ID,
      lastAcceptedRevision: 0,
    });

    expect(result).toEqual({
      emitted: false,
      reason: 'rejected',
      rejectCode: DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
    });
  });

  it('rejects idempotent replay when stored organizationId mismatches (IR-029-R2)', async () => {
    process.env.DISCOUNT_PROJECTION_COMMAND_EMIT = 'true';
    const command = buildDiscountProjectionCommand({
      operation: 'ATTACH',
      idempotencyKey: 'idem-replay-mismatch',
      revision: 1,
      billingDiscountId: DISCOUNT_ID,
      billingSubscriptionId: SUB_ID,
      organizationId: ORG_ID,
      percentOff: 100,
      currency: 'EUR',
      failSafeBlockCharges: true,
    });

    const tx = {
      billingDomainEventOutbox: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'outbox-1',
          organizationId: 'wrong-org',
          aggregateId: DISCOUNT_ID,
          idempotencyKey: command.idempotencyKey,
          payload: command,
        }),
        create: jest.fn(),
      },
      billingDomainEventOutboxDelivery: { create: jest.fn() },
    };

    const result = await service.emitProjectionWithTenantBinding(tx as never, {
      command,
      loadedOrganizationId: ORG_ID,
      loadedBillingSubscriptionId: SUB_ID,
      lastAcceptedRevision: 0,
    });

    expect(result).toEqual({
      emitted: false,
      reason: 'rejected',
      rejectCode: DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
    });
    expect(tx.billingDomainEventOutbox.create).not.toHaveBeenCalled();
  });

  it('persists expiry with EXPIRED status and expiredAt', async () => {
    const expiredAt = new Date('2026-06-01T12:00:00.000Z');
    const update = jest
      .fn()
      .mockResolvedValueOnce({
        ...baseDiscount(),
        validTo: expiredAt,
        expiredAt,
        status: BillingDiscountStatus.EXPIRED,
      })
      .mockResolvedValueOnce({
        ...baseDiscount(),
        validTo: expiredAt,
        expiredAt,
        status: BillingDiscountStatus.EXPIRED,
      });
    const tx = {
      billingDiscount: {
        update,
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          ...baseDiscount(),
          validTo: expiredAt,
          expiredAt,
          status: BillingDiscountStatus.EXPIRED,
        }),
      },
      billingCommercialConditionHistory: { create: jest.fn().mockResolvedValue({}) },
      billingDomainEventOutbox: { findUnique: jest.fn().mockResolvedValue(null) },
    };

    jest.spyOn(service, 'emitProjectionWithTenantBinding').mockResolvedValue({
      emitted: false,
      reason: 'feature_disabled',
    });

    const { discount } = await service.expireDiscountInTransaction(tx as never, {
      organizationId: ORG_ID,
      subscription: { id: SUB_ID, organizationId: ORG_ID },
      actor: {},
      existing: baseDiscount() as never,
      validTo: expiredAt,
    });

    expect(discount.status).toBe(BillingDiscountStatus.EXPIRED);
    expect(discount.expiredAt).toEqual(expiredAt);
    expect(tx.billingCommercialConditionHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventType: BillingCommercialConditionEventType.DISCOUNT_EXPIRED,
        }),
      }),
    );
  });

  it('arms persisted commercial block when projection is rejected and failSafeBlockCharges (CAT-03)', async () => {
    process.env.DISCOUNT_PROJECTION_COMMAND_EMIT = 'true';
    const discount = baseDiscount();
    const tx = {
      billingDiscount: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ ...discount, id: DISCOUNT_ID }),
        update: jest.fn().mockResolvedValue({
          ...discount,
          commercialBlockActive: true,
          commercialBlockReason: 'PROJECTION_REJECTED:STALE_REVISION',
        }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          ...discount,
          commercialBlockActive: true,
          commercialBlockReason: 'PROJECTION_REJECTED:STALE_REVISION',
        }),
      },
      billingSubscriptionItem: { findFirst: jest.fn().mockResolvedValue({ id: 'item-1' }) },
      billingCommercialConditionHistory: { create: jest.fn().mockResolvedValue({}) },
      billingDomainEventOutbox: { findUnique: jest.fn().mockResolvedValue(null) },
    };

    jest.spyOn(service, 'emitProjectionWithTenantBinding').mockResolvedValue({
      emitted: false,
      reason: 'rejected',
      rejectCode: DiscountProjectionCommandRejectCode.STALE_REVISION,
    });

    const { discount: updated } = await service.createDiscountInTransaction(tx as never, {
      organizationId: ORG_ID,
      subscription: { id: SUB_ID, organizationId: ORG_ID },
      actor: { idempotencyKey: 'admin-add' },
      discountType: BillingDiscountType.PERCENTAGE,
      percentBps: 10000,
      validFrom: new Date('2026-01-01T00:00:00.000Z'),
      subscriptionItemId: 'item-1',
    });

    expect(tx.billingDiscount.update).toHaveBeenCalled();
    expect(updated.commercialBlockActive).toBe(true);
  });

  it('rejects unapproved stack when another ACTIVE discount exists (SUB-P2-PR-031)', async () => {
    const tx = {
      billingSubscriptionItem: { findFirst: jest.fn() },
      billingDiscount: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'prior-disc', status: BillingDiscountStatus.ACTIVE, subscriptionItemId: null },
        ]),
      },
    };
    await expect(
      service.createDiscountInTransaction(tx as never, {
        organizationId: ORG_ID,
        subscription: { id: SUB_ID, organizationId: ORG_ID },
        actor: {},
        discountType: BillingDiscountType.PERCENTAGE,
        percentBps: 5000,
        validFrom: new Date('2026-01-01T00:00:00.000Z'),
      }),
    ).rejects.toMatchObject({
      response: { code: DiscountStackingPolicyErrorCode.STACKING_MUTATION_DENIED },
    });
  });

  it('expires prior discount on approved replacement (SUB-P2-PR-031)', async () => {
    const prior = baseDiscount({ id: 'prior-disc' });
    const expireSpy = jest
      .spyOn(service, 'expireDiscountInTransaction')
      .mockResolvedValue({ discount: { ...prior, status: BillingDiscountStatus.EXPIRED } as never });
    const tx = {
      billingSubscriptionItem: { findFirst: jest.fn() },
      billingDiscount: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'prior-disc', status: BillingDiscountStatus.ACTIVE, subscriptionItemId: null },
        ]),
        findUniqueOrThrow: jest
          .fn()
          .mockResolvedValueOnce(prior)
          .mockResolvedValue({ ...baseDiscount(), id: 'new-disc' }),
        create: jest.fn().mockResolvedValue({ ...baseDiscount(), id: 'new-disc' }),
      },
      billingCommercialConditionHistory: { create: jest.fn().mockResolvedValue({}) },
      billingDomainEventOutbox: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    jest.spyOn(service, 'emitProjectionWithTenantBinding').mockResolvedValue({
      emitted: false,
      reason: 'feature_disabled',
    });

    await service.createDiscountInTransaction(tx as never, {
      organizationId: ORG_ID,
      subscription: { id: SUB_ID, organizationId: ORG_ID },
      actor: {},
      discountType: BillingDiscountType.PERCENTAGE,
      percentBps: 2500,
      validFrom: new Date('2026-02-01T00:00:00.000Z'),
      replacesDiscountId: 'prior-disc',
    });

    expect(expireSpy).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        existing: expect.objectContaining({ id: 'prior-disc' }),
      }),
    );
    expireSpy.mockRestore();
  });

  it('does not clear commercial block from price preview alone', async () => {
    const update = jest.fn();
    const tx = {
      billingDiscount: {
        update,
        findFirst: jest.fn().mockResolvedValue({
          ...baseDiscount(),
          commercialBlockActive: true,
        }),
      },
    };
    const stillBlocked = await service.hasPersistedCommercialChargeBlock(tx as never, ORG_ID);
    expect(stillBlocked).toBe(true);
    expect(update).not.toHaveBeenCalled();
  });
});