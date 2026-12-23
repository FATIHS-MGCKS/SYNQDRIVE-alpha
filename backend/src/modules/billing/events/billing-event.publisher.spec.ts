import { BillingDomainEventType } from '../domain/billing-domain.events';
import { BillingEventPublisher } from './billing-event.publisher';

describe('BillingEventPublisher', () => {
  const audit = { log: jest.fn().mockResolvedValue({ id: 'audit-1' }) };
  let publisher: BillingEventPublisher;

  beforeEach(() => {
    jest.clearAllMocks();
    publisher = new BillingEventPublisher(audit as never);
  });

  it('persists domain events via audit log without email side effects', async () => {
    const listener = jest.fn();
    publisher.registerListener(listener);

    await publisher.publishSubscriptionSynced('org-1', {
      stripeSubscriptionId: 'sub_1',
    });

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-1',
        action: BillingDomainEventType.SUBSCRIPTION_SYNCED,
        entityType: 'BillingDomainEvent',
      }),
    );
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        type: BillingDomainEventType.SUBSCRIPTION_SYNCED,
        organizationId: 'org-1',
      }),
    );
  });

  it('exposes a subscription-changed outbox producer factory', () => {
    const outboxProducer = publisher.subscriptionChangedOutbox();
    expect(outboxProducer.isEnabled()).toBe(false);
  });

  it('exposes a discount-projection command outbox producer factory', () => {
    const discountProducer = publisher.discountProjectionCommand();
    expect(discountProducer.isEnabled()).toBe(false);
  });

  it('persists discount projection command audit events', async () => {
    await publisher.publishDiscountProjectionCommandEmitted('org-1', {
      billingDiscountId: 'disc-1',
      revision: 1,
      operation: 'ATTACH',
    });

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-1',
        action: BillingDomainEventType.DISCOUNT_PROJECTION_COMMAND,
      }),
    );
  });
});
