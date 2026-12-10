import { BillingStripeCatalogV2OutboxProcessorService } from './billing-stripe-catalog-v2-outbox.processor.service';

describe('BillingStripeCatalogV2OutboxProcessorService', () => {
  const originalConsumerFlag = process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED;

  afterEach(() => {
    if (originalConsumerFlag === undefined) {
      delete process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED;
    } else {
      process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED = originalConsumerFlag;
    }
  });

  it('does not claim when consumer flag is disabled', async () => {
    delete process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED;
    const repository = {
      claimPendingStripeCatalogV2OutboxEvents: jest.fn(),
    };
    const processor = new BillingStripeCatalogV2OutboxProcessorService(
      repository as never,
      { syncPriceVersion: jest.fn() } as never,
    );

    const results = await processor.processPendingBatch('worker-1');
    expect(results).toEqual([]);
    expect(repository.claimPendingStripeCatalogV2OutboxEvents).not.toHaveBeenCalled();
  });
});