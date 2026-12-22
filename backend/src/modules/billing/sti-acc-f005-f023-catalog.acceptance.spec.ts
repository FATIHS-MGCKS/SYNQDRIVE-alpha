import { BillingInterval, BillingModel, BillingPriceVersionStatus, BillingStripeMode } from '@prisma/client';
import * as stripeClientUtil from './stripe-client.util';
import { StripeCatalogMappingService } from './stripe-catalog-mapping.service';
import { StripeCatalogSyncService } from './stripe-catalog-sync.service';
import { CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA } from './domain/stripe-catalog-publish-manifest';
import { BillingStripeCatalogV2OutboxProcessorService } from './billing-stripe-catalog-v2-outbox.processor.service';

describe('STI-P2-PR-022 catalog acceptance', () => {
  describe('ACC-F005-MOCK-DRYRUN', () => {
    const versionId = 'ver-dry';
    const productId = 'prod-dry';
    const bookId = 'book-dry';

    const prisma: any = {
      billingStripeCatalogMapping: {
        findFirst: jest.fn(async () => null),
        findUnique: jest.fn(async () => null),
      },
      billingPriceVersion: {
        findUnique: jest.fn(async () => ({
          id: versionId,
          priceBookId: bookId,
          status: BillingPriceVersionStatus.ACTIVE,
          publishedAt: new Date('2026-01-01T00:00:00.000Z'),
          tierMode: 'VOLUME',
          tiers: [{ minVehicles: 1, maxVehicles: 10, unitPriceCents: 1500, sortOrder: 0 }],
          priceBook: {
            id: bookId,
            currency: 'EUR',
            interval: BillingInterval.MONTHLY,
            billingModel: BillingModel.PER_CONNECTED_VEHICLE,
            billingProductId: productId,
            billingProduct: { id: productId, key: 'RENTAL', name: 'Rental', description: null },
          },
        })),
      },
    };

    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'stripe.secretKey') return 'sk_test_dryrun';
        if (key === 'STRIPE_ACCOUNT_ID') return 'acct_dryrun01';
        if (key === 'STRIPE_ACCOUNT_ID_VERIFIED') return 'true';
        return '';
      }),
    };

    it('returns manifest and plan without Stripe SDK calls', async () => {
      const stripeSpy = jest.spyOn(stripeClientUtil, 'getStripeClient');
      const catalogMappings = new StripeCatalogMappingService(prisma as never, configService as never);
      const sync = new StripeCatalogSyncService(prisma as never, configService as never, catalogMappings);

      const result = await sync.dryRunSyncPriceVersion({ priceVersionId: versionId });

      expect(result.dryRun).toBe(true);
      expect(result.manifest.schema).toBe(CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA);
      expect(result.manifestValid).toBe(true);
      expect(result.wouldCreateProduct).toBe(true);
      expect(result.wouldCreatePrice).toBe(true);
      expect(stripeSpy).not.toHaveBeenCalled();
      stripeSpy.mockRestore();
    });
  });

  describe('ACC-F023-ACCOUNT-VERIFY', () => {
    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'stripe.secretKey') return 'sk_test_verify';
        if (key === 'STRIPE_ACCOUNT_ID') return 'acct_verify_fixture';
        if (key === 'STRIPE_ACCOUNT_ID_VERIFIED') return 'false';
        return '';
      }),
    };

    it('confirms configured account id against authenticated Stripe account (mocked)', async () => {
      const stripeMock = {
        accounts: {
          retrieve: jest.fn(async () => ({
            id: 'acct_verify_fixture',
            livemode: false,
          })),
        },
      };
      jest.spyOn(stripeClientUtil, 'getStripeClient').mockReturnValue(stripeMock as never);

      const service = new StripeCatalogMappingService({} as never, configService as never);
      const result = await service.verifyConfiguredStripeAccount();

      expect(result.matches).toBe(true);
      expect(result.attestationReady).toBe(true);
      expect(result.authenticatedAccountId).toBe('acct_verify_fixture');
      expect(stripeMock.accounts.retrieve).toHaveBeenCalledTimes(1);
      stripeClientUtil.resetStripeClientForTests();
    });

    it('fails closed when provider account id does not match configuration', async () => {
      const stripeMock = {
        accounts: {
          retrieve: jest.fn(async () => ({
            id: 'acct_other',
            livemode: false,
          })),
        },
      };
      jest.spyOn(stripeClientUtil, 'getStripeClient').mockReturnValue(stripeMock as never);

      const service = new StripeCatalogMappingService({} as never, configService as never);
      await expect(service.verifyConfiguredStripeAccount()).rejects.toMatchObject({
        response: { code: 'STRIPE_CATALOG_ACCOUNT_PROVIDER_MISMATCH' },
      });
      stripeClientUtil.resetStripeClientForTests();
    });
  });

  describe('ACC-F005-CONTRACT worker gate', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...originalEnv };
    });

    it('skips dispatch when runtime account does not match payload externalTarget', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_worker';
      process.env.STRIPE_ACCOUNT_ID = 'acct_runtime_worker';
      process.env.STRIPE_ACCOUNT_ID_VERIFIED = 'true';
      process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED = 'true';

      const repository = {
        claimPendingStripeCatalogV2OutboxEvents: jest.fn(async () => [
          {
            id: 'evt-1',
            payload: {
              payloadVersion: 2,
              priceVersionId: 'ver-1',
              priceBookId: 'book-1',
              transitionAt: '2026-01-01T00:00:00.000Z',
              publishedAt: '2026-01-01T00:00:00.000Z',
              idempotencyKey: 'key',
              externalTarget: {
                kind: 'STRIPE',
                stripeMode: BillingStripeMode.TEST,
                stripeAccountId: 'acct_payload_mismatch',
              },
            },
          },
        ]),
        markStripeCatalogV2OutboxRetry: jest.fn(async () => ({ outcome: 'retry' })),
        markStripeCatalogV2OutboxSkipped: jest.fn(),
        markStripeCatalogV2OutboxPublished: jest.fn(),
      };

      const catalogSync = {
        validateOutboxPublishManifest: jest.fn(),
        syncPriceVersion: jest.fn(),
      };

      const processor = new BillingStripeCatalogV2OutboxProcessorService(
        repository as never,
        catalogSync as never,
      );

      const results = await processor.processPendingBatch('worker-verify');
      expect(results[0]?.outcome).toBe('skipped');
      expect(repository.markStripeCatalogV2OutboxRetry).toHaveBeenCalled();
      expect(catalogSync.syncPriceVersion).not.toHaveBeenCalled();
    });
  });
});