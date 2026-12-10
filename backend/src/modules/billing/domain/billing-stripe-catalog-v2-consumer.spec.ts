import {
  isStripeCatalogExternalTargetAttested,
  isStripeCatalogV2ConsumerEnabled,
  resolveStripeCatalogExternalTarget,
} from './billing-stripe-catalog-v2-consumer';

describe('billing-stripe-catalog-v2-consumer domain', () => {
  it('defaults consumer flag to disabled', () => {
    expect(isStripeCatalogV2ConsumerEnabled({} as NodeJS.ProcessEnv)).toBe(false);
  });

  it('rejects fixture account ids even when verified flag is set', () => {
    const target = resolveStripeCatalogExternalTarget({
      STRIPE_SECRET_KEY: 'sk_test_mock',
      BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED: 'true',
      STRIPE_ACCOUNT_ID: 'acct_unverified_fixture',
      STRIPE_ACCOUNT_ID_VERIFIED: 'true',
      STRIPE_ENVIRONMENT: 'TEST',
    } as NodeJS.ProcessEnv);
    expect(target).toEqual({ kind: 'NONE', reason: 'STRIPE_TARGET_UNVERIFIED' });
    expect(isStripeCatalogExternalTargetAttested('acct_unverified_fixture')).toBe(false);
  });

  it('returns STRIPE target when consumer enabled and account attested', () => {
    const target = resolveStripeCatalogExternalTarget({
      STRIPE_SECRET_KEY: 'sk_test_mock',
      BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED: 'true',
      STRIPE_ACCOUNT_ID: 'acct_12345',
      STRIPE_ACCOUNT_ID_VERIFIED: 'true',
      STRIPE_ENVIRONMENT: 'TEST',
    } as NodeJS.ProcessEnv);
    expect(target).toEqual({
      kind: 'STRIPE',
      stripeMode: 'TEST',
      stripeAccountId: 'acct_12345',
    });
  });
});