import { BillingStripeMode } from '@prisma/client';
import * as stripeClientUtil from './stripe-client.util';
import { buildDiscountProjectionCommand } from './domain/discount-projection-command';
import { isDiscountProjectionConsumerEnabled } from './stripe/discount-projection/discount-projection-consumer';
import { resolveDiscountProjectionMapping } from './stripe/discount-projection/discount-projection-mapping';
import { StripeDiscountProjectionService } from './stripe/discount-projection/stripe-discount-projection.service';
import type { DiscountProjectionStripePort } from './stripe/discount-projection/discount-projection.types';
import { DiscountProjectionStatus } from './stripe/discount-projection/discount-projection-state';
import { BillingStripeDiscountProjectionOutboxProcessorService } from './billing-stripe-discount-projection-outbox.processor.service';

const SUB_ID = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
const DISC_ID = 'c3d4e5f6-a7b8-4901-c234-567890abcdef';
const ORG_ID = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';

describe('CAT-03 / JA-STI discount projection acceptance', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('ACC-CAT-03: consumer defaults off (financial activation gated)', () => {
    expect(isDiscountProjectionConsumerEnabled()).toBe(false);
  });

  it('ACC-JA-STI-01: projects 100% discount via coupon + subscription attach (mocked)', async () => {
    const prisma = {
      billingSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          id: SUB_ID,
          organizationId: ORG_ID,
          stripeSubscriptionId: 'sub_stripe',
          stripeCustomerId: 'cus_1',
          stripeMode: BillingStripeMode.TEST,
          currentPeriodEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        }),
      },
      billingDiscount: {
        findUnique: jest.fn().mockResolvedValue({ stripeCouponId: 'coupon_existing' }),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const config = { get: jest.fn(() => 'sk_test_mock') };
    const service = new StripeDiscountProjectionService(prisma as never, config as never);

    const stripePort: DiscountProjectionStripePort = {
      createCoupon: jest.fn(async () => ({ id: 'coupon_100' })),
      updateSubscription: jest.fn(async () => undefined),
      pauseSubscriptionCollection: jest.fn(async () => undefined),
      resumeSubscriptionCollection: jest.fn(async () => undefined),
    };

    const command = buildDiscountProjectionCommand({
      operation: 'CREATE_COUPON',
      idempotencyKey: 'idem-discount-100pct-rev1',
      revision: 1,
      billingDiscountId: DISC_ID,
      billingSubscriptionId: SUB_ID,
      organizationId: ORG_ID,
      percentOff: 100,
      failSafeBlockCharges: true,
    });

    const mapping = resolveDiscountProjectionMapping(command);
    expect(mapping.ok).toBe(true);

    const result = await service.executeCommand(command, stripePort);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.status).toBe(DiscountProjectionStatus.PROJECTED_OK);
    }
    expect(stripePort.createCoupon).toHaveBeenCalled();
    expect(stripePort.updateSubscription).toHaveBeenCalled();
  });

  it('ACC-JA-STI-02: EXPIRE clears subscription discounts (mocked paid renewal path)', async () => {
    const prisma = {
      billingSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          id: SUB_ID,
          organizationId: ORG_ID,
          stripeSubscriptionId: 'sub_stripe',
          stripeCustomerId: 'cus_1',
          stripeMode: BillingStripeMode.TEST,
          currentPeriodEnd: new Date(Date.now() - 60_000),
        }),
      },
      billingDiscount: {
        findUnique: jest.fn().mockResolvedValue({ stripeCouponId: 'coupon_old' }),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const config = { get: jest.fn(() => 'sk_test_mock') };
    const service = new StripeDiscountProjectionService(prisma as never, config as never);

    const updateSubscription = jest.fn(async () => undefined);
    const stripePort: DiscountProjectionStripePort = {
      createCoupon: jest.fn(),
      updateSubscription,
      pauseSubscriptionCollection: jest.fn(),
      resumeSubscriptionCollection: jest.fn(),
    };

    const command = buildDiscountProjectionCommand({
      operation: 'EXPIRE',
      idempotencyKey: 'idem-discount-expire-rev3',
      revision: 3,
      billingDiscountId: DISC_ID,
      billingSubscriptionId: SUB_ID,
      organizationId: ORG_ID,
      failSafeBlockCharges: true,
    });

    const result = await service.executeCommand(command, stripePort);
    expect(result.ok).toBe(true);
    expect(updateSubscription).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({ discounts: [] }),
      }),
    );
  });

  it('ACC-JA-STI-09 / ACC-F004-FAILSAFE: unsupported mapping pauses when fail-safe armed', async () => {
    const prisma = {
      billingSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          id: SUB_ID,
          organizationId: ORG_ID,
          stripeSubscriptionId: 'sub_stripe',
          stripeCustomerId: 'cus_1',
          stripeMode: BillingStripeMode.TEST,
          currentPeriodEnd: new Date(Date.now() + 60 * 60 * 1000),
        }),
      },
      billingDiscount: {
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const config = { get: jest.fn(() => 'sk_test_mock') };
    const service = new StripeDiscountProjectionService(prisma as never, config as never);

    const pauseSubscriptionCollection = jest.fn(async () => undefined);
    const stripePort: DiscountProjectionStripePort = {
      createCoupon: jest.fn(),
      updateSubscription: jest.fn(),
      pauseSubscriptionCollection,
      resumeSubscriptionCollection: jest.fn(),
    };

    const command = buildDiscountProjectionCommand({
      operation: 'ATTACH',
      idempotencyKey: 'idem-discount-failscope-rev1',
      revision: 1,
      billingDiscountId: DISC_ID,
      billingSubscriptionId: SUB_ID,
      organizationId: ORG_ID,
      percentOff: 10,
      itemScopes: ['line-1'],
      failSafeBlockCharges: true,
    });

    const result = await service.executeCommand(command, stripePort);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.retryable).toBe(false);
      expect(result.pausedCollection).toBe(true);
    }
    expect(stripePort.createCoupon).not.toHaveBeenCalled();
    expect(pauseSubscriptionCollection).toHaveBeenCalled();
  });

  it('ACC-JA-STI-09: unsupported mapping pauses via default Stripe port (no injected port)', async () => {
    const prisma = {
      billingSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          id: SUB_ID,
          organizationId: ORG_ID,
          stripeSubscriptionId: 'sub_stripe',
          stripeCustomerId: 'cus_1',
          stripeMode: BillingStripeMode.TEST,
          currentPeriodEnd: new Date(Date.now() + 60 * 60 * 1000),
        }),
      },
      billingDiscount: {
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const config = { get: jest.fn(() => 'sk_test_mock') };
    const service = new StripeDiscountProjectionService(prisma as never, config as never);

    const pauseSubscriptionCollection = jest.fn(async () => undefined);
    jest.spyOn(stripeClientUtil, 'getStripeClient').mockReturnValue({} as never);
    jest.spyOn(service, 'createStripePort').mockReturnValue({
      createCoupon: jest.fn(),
      updateSubscription: jest.fn(),
      pauseSubscriptionCollection,
      resumeSubscriptionCollection: jest.fn(),
    });

    const command = buildDiscountProjectionCommand({
      operation: 'ATTACH',
      idempotencyKey: 'idem-discount-failscope-rev1',
      revision: 1,
      billingDiscountId: DISC_ID,
      billingSubscriptionId: SUB_ID,
      organizationId: ORG_ID,
      percentOff: 10,
      itemScopes: ['line-1'],
      failSafeBlockCharges: true,
    });

    const result = await service.executeCommand(command);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.pausedCollection).toBe(true);
    }
    expect(pauseSubscriptionCollection).toHaveBeenCalled();
  });

  it('processor wires STI consumer id path when enabled', async () => {
    process.env.STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED = 'true';
    const repository = {
      claimPendingDeliveries: jest.fn(async () => []),
    };
    const projection = { executeCommand: jest.fn() };
    const processor = new BillingStripeDiscountProjectionOutboxProcessorService(
      repository as never,
      projection as never,
    );
    await processor.processPendingBatch('worker-cat03');
    expect(repository.claimPendingDeliveries).toHaveBeenCalled();
  });
});