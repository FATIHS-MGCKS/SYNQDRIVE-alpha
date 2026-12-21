import { PINNED_STRIPE_API_VERSION } from '@shared/stripe/stripe-api-version';
import {
  getPinnedStripeApiVersion,
  getStripeClient,
  resetStripeClientForTests,
} from './stripe-client.util';

const stripeCtor = jest.fn().mockImplementation(() => ({}));

jest.mock('stripe', () => {
  const StripeMock = jest.fn().mockImplementation((...args: unknown[]) => stripeCtor(...args));
  return { __esModule: true, default: StripeMock };
});

describe('stripe-client.util', () => {
  const originalSecret = process.env.STRIPE_SECRET_KEY;

  beforeEach(() => {
    resetStripeClientForTests();
    stripeCtor.mockClear();
    process.env.STRIPE_SECRET_KEY = 'sk_test_sti_p2_pr_001';
  });

  afterEach(() => {
    resetStripeClientForTests();
    process.env.STRIPE_SECRET_KEY = originalSecret;
  });

  it('exposes the pinned SDK API version (ACC-F001-API-PIN)', () => {
    expect(getPinnedStripeApiVersion()).toBe(PINNED_STRIPE_API_VERSION);
    expect(PINNED_STRIPE_API_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}\./);
  });

  it('constructs Stripe with pinned apiVersion', () => {
    getStripeClient();
    expect(stripeCtor).toHaveBeenCalledWith('sk_test_sti_p2_pr_001', {
      typescript: true,
      apiVersion: PINNED_STRIPE_API_VERSION,
    });
  });
});