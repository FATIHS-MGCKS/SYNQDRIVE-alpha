import {
  STRIPE_CATALOG_HISTORIC_ACCOUNT_ID,
  resolvePersistedStripeCatalogAccountId,
} from './domain/stripe-catalog-mapping';

describe('Stripe catalog mapping account identity (P5-PR1)', () => {
  it('uses UNVERIFIED when account id is missing or not verified', () => {
    expect(
      resolvePersistedStripeCatalogAccountId({
        configuredAccountId: 'acct_test_1',
        accountIdVerified: false,
      }),
    ).toBe(STRIPE_CATALOG_HISTORIC_ACCOUNT_ID);
    expect(
      resolvePersistedStripeCatalogAccountId({
        configuredAccountId: null,
        accountIdVerified: true,
      }),
    ).toBe(STRIPE_CATALOG_HISTORIC_ACCOUNT_ID);
  });

  it('persists verified configured account id without guessing', () => {
    expect(
      resolvePersistedStripeCatalogAccountId({
        configuredAccountId: 'acct_test_verified',
        accountIdVerified: true,
      }),
    ).toBe('acct_test_verified');
  });
});