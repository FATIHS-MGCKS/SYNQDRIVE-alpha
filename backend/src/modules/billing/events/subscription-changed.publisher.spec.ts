import { randomUUID } from 'node:crypto';
import { BillingDomainEventType } from '../domain/billing-domain.events';
import { BillingOutboxAggregateIdRejectedError } from '../domain/billing-outbox';
import { SubscriptionChangedOutboxPublisher } from './subscription-changed.publisher';

const ORG_ID = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
const SUB_ID = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

describe('SubscriptionChangedOutboxPublisher (SUB-P2-PR-004)', () => {
  const publisher = new SubscriptionChangedOutboxPublisher();

  const baseInput = {
    organizationId: ORG_ID,
    billingSubscriptionId: SUB_ID,
    sequence: 2,
    eventOrigin: 'LIFECYCLE' as const,
    idempotencyKey: 'subscription-changed:test:2',
    correlationId: 'corr-outbox-test-01',
  };

  afterEach(() => {
    delete process.env.BILLING_OUTBOX_UUID_AGGREGATE_ID;
  });

  it('is a no-op when BILLING_OUTBOX_UUID_AGGREGATE_ID is off', async () => {
    const tx = { billingDomainEventOutbox: { create: jest.fn() } };
    const result = await publisher.enqueueInTransaction(tx as never, baseInput);
    expect(result).toEqual({ emitted: false, reason: 'feature_disabled' });
    expect(tx.billingDomainEventOutbox.create).not.toHaveBeenCalled();
  });

  describe('with UUID aggregate outbox flag enabled', () => {
    beforeEach(() => {
      process.env.BILLING_OUTBOX_UUID_AGGREGATE_ID = 'true';
    });

    it('rejects Stripe sub_* aggregateId before outbox insert (CAT-01)', async () => {
      const tx = {
        billingDomainEventOutbox: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn(),
        },
        billingDomainEventOutboxDelivery: { create: jest.fn() },
      };

      await expect(
        publisher.enqueueInTransaction(tx as never, {
          ...baseInput,
          billingSubscriptionId: 'sub_1NxYzStripeSubscriptionId',
        }),
      ).rejects.toBeInstanceOf(BillingOutboxAggregateIdRejectedError);

      expect(tx.billingDomainEventOutbox.create).not.toHaveBeenCalled();
    });

    it('does not emit sub_* aggregateId when legacy resolver prefers Stripe id', async () => {
      const tx = {
        billingDomainEventOutbox: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn(),
        },
        billingDomainEventOutboxDelivery: { create: jest.fn() },
      };

      await expect(
        publisher.enqueueInTransaction(tx as never, {
          ...baseInput,
          legacyStripeSubscriptionId: 'sub_legacyStripeId',
          preferLegacyStripeAggregateId: true,
        }),
      ).rejects.toBeInstanceOf(BillingOutboxAggregateIdRejectedError);

      expect(tx.billingDomainEventOutbox.create).not.toHaveBeenCalled();
    });

    it('writes CBE payload with UUID aggregateId on the outbox row', async () => {
      const outboxEventId = randomUUID();
      const tx = {
        billingDomainEventOutbox: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({
            id: outboxEventId,
            aggregateId: SUB_ID,
            idempotencyKey: baseInput.idempotencyKey,
          }),
        },
        billingDomainEventOutboxDelivery: {
          create: jest.fn().mockResolvedValue({ id: randomUUID() }),
        },
      };

      const result = await publisher.enqueueInTransaction(tx as never, baseInput);

      expect(result.emitted).toBe(true);
      if (!result.emitted) {
        throw new Error('expected emitted outbox');
      }
      expect(result.aggregateId).toBe(SUB_ID);
      expect(tx.billingDomainEventOutbox.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            eventType: BillingDomainEventType.SUBSCRIPTION_CHANGED,
            aggregateId: SUB_ID,
            payload: expect.objectContaining({
              schemaVersion: 'cbe.outbox.subscription-changed.v1',
              aggregateId: SUB_ID,
              billingSubscriptionId: SUB_ID,
              sequence: 2,
              eventOrigin: 'LIFECYCLE',
            }),
          }),
        }),
      );
    });

    it('propagates outbox insert failures so the surrounding transaction rolls back', async () => {
      const tx = {
        billingDomainEventOutbox: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockRejectedValue(new Error('outbox insert failed')),
        },
        billingDomainEventOutboxDelivery: { create: jest.fn() },
      };

      await expect(publisher.enqueueInTransaction(tx as never, baseInput)).rejects.toThrow(
        'outbox insert failed',
      );
      expect(tx.billingDomainEventOutboxDelivery.create).not.toHaveBeenCalled();
    });
  });
});