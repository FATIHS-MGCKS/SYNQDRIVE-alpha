import { BillingDomainEventType } from './domain/billing-domain.events';
import { buildDiscountProjectionCommand } from './domain/discount-projection-command';
import { BillingStripeDiscountProjectionOutboxProcessorService } from './billing-stripe-discount-projection-outbox.processor.service';

describe('BillingStripeDiscountProjectionOutboxProcessorService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('does not claim deliveries when consumer flag is off', async () => {
    const repository = { claimPendingDeliveries: jest.fn() };
    const projection = { executeCommand: jest.fn() };
    const processor = new BillingStripeDiscountProjectionOutboxProcessorService(
      repository as never,
      projection as never,
    );

    const results = await processor.processPendingBatch('worker-1');
    expect(results).toEqual([]);
    expect(repository.claimPendingDeliveries).not.toHaveBeenCalled();
  });

  it('marks delivery delivered when projection succeeds', async () => {
    process.env.STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED = 'true';
    const repository = {
      claimPendingDeliveries: jest.fn(async () => [
        {
          id: 'del-1',
          outboxEventId: 'evt-1',
          outboxEvent: {
            eventType: BillingDomainEventType.DISCOUNT_PROJECTION_COMMAND,
            payload: buildDiscountProjectionCommand({
              operation: 'ATTACH',
              idempotencyKey: 'idem-discount-attach-rev1',
              revision: 1,
              billingDiscountId: 'c3d4e5f6-a7b8-4901-c234-567890abcdef',
              billingSubscriptionId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
              organizationId: 'faa710c9-6d91-4079-a7d5-91fdccdec14a',
              percentOff: 10,
              currency: 'EUR',
            }),
          },
        },
      ]),
      markDeliveryDelivered: jest.fn(),
      markDeliveryRetry: jest.fn(),
    };
    const projection = {
      executeCommand: jest.fn(async () => ({
        ok: true,
        status: 'PROJECTED_OK',
        intentHash: 'abc',
        pausedCollection: false,
      })),
    };
    const processor = new BillingStripeDiscountProjectionOutboxProcessorService(
      repository as never,
      projection as never,
    );

    const results = await processor.processPendingBatch('worker-1');
    expect(results[0]?.outcome).toBe('projected');
    expect(repository.markDeliveryDelivered).toHaveBeenCalledWith('del-1', 'evt-1');
  });
});