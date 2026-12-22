import { BillingStripeMode } from '@prisma/client';
import {
  buildCatalogPublishSyncManifest,
  buildCatalogSyncDeliveryIdempotencyKey,
  CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA,
  assertWorkerRuntimeMatchesPayloadTarget,
  validateCatalogPublishSyncManifest,
} from './stripe-catalog-publish-manifest';

describe('stripe-catalog-publish-manifest (ACC-F005-CONTRACT)', () => {
  const publishPayload = {
    payloadVersion: 2,
    priceVersionId: 'ver-1',
    priceBookId: 'book-1',
    transitionAt: '2026-01-01T00:00:00.000Z',
    publishedAt: '2026-01-01T00:00:00.000Z',
    idempotencyKey: 'price-version-publish:ver-1:2026-01-01T00:00:00.000Z',
    externalTarget: {
      kind: 'STRIPE' as const,
      stripeMode: BillingStripeMode.TEST,
      stripeAccountId: 'acct_contract01',
    },
  };

  it('builds cbe.catalog-publish-manifest.v1 with stable delivery idempotency key', () => {
    const manifest = buildCatalogPublishSyncManifest({
      publishPayload,
      context: {
        priceVersionId: 'ver-1',
        priceBookId: 'book-1',
        publishedAt: publishPayload.publishedAt,
        currency: 'EUR',
        billingInterval: 'MONTHLY',
        tierMode: 'VOLUME',
        tierCount: 2,
      },
    });

    expect(manifest.schema).toBe(CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA);
    expect(manifest.deliveryIdempotencyKey).toBe(
      buildCatalogSyncDeliveryIdempotencyKey({
        priceVersionId: 'ver-1',
        stripeMode: BillingStripeMode.TEST,
        stripeAccountId: 'acct_contract01',
        intentRevision: 1,
      }),
    );
    expect(validateCatalogPublishSyncManifest(manifest).ok).toBe(true);
  });

  it('rejects invalid manifest shape', () => {
    const result = validateCatalogPublishSyncManifest({ schema: 'wrong' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBeDefined();
      expect(result.issues.length).toBeGreaterThan(0);
    }
  });

  it('detects poison account mismatch between payload and runtime', () => {
    const previousSecret = process.env.STRIPE_SECRET_KEY;
    const previousAccount = process.env.STRIPE_ACCOUNT_ID;
    const previousVerified = process.env.STRIPE_ACCOUNT_ID_VERIFIED;
    const previousConsumer = process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED;
    process.env.STRIPE_SECRET_KEY = 'sk_test_contract';
    process.env.STRIPE_ACCOUNT_ID = 'acct_runtime01';
    process.env.STRIPE_ACCOUNT_ID_VERIFIED = 'true';
    process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED = 'true';

    try {
      expect(() =>
        assertWorkerRuntimeMatchesPayloadTarget({
          payloadTarget: {
            kind: 'STRIPE',
            stripeMode: BillingStripeMode.TEST,
            stripeAccountId: 'acct_other02',
          },
        }),
      ).toThrow(expect.objectContaining({ code: 'STRIPE_CATALOG_POISON_ACCOUNT_MISMATCH' }));
    } finally {
      process.env.STRIPE_SECRET_KEY = previousSecret;
      process.env.STRIPE_ACCOUNT_ID = previousAccount;
      process.env.STRIPE_ACCOUNT_ID_VERIFIED = previousVerified;
      if (previousConsumer === undefined) {
        delete process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED;
      } else {
        process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED = previousConsumer;
      }
    }
  });
});