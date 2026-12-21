import {
  resolveStripeRequiredInProduction,
  StripeStartupPolicyViolationError,
  STRIPE_STARTUP_POLICY_ERROR,
  validateStripeStartupPolicyOrThrow,
} from './stripe-startup-policy.util';

describe('stripe-startup-policy.util', () => {
  it('parses STRIPE_REQUIRED_IN_PRODUCTION', () => {
    expect(resolveStripeRequiredInProduction(undefined)).toBe(false);
    expect(resolveStripeRequiredInProduction('false')).toBe(false);
    expect(resolveStripeRequiredInProduction('true')).toBe(true);
  });

  it('allows missing Stripe secret outside production (ACC-F022-STARTUP-POLICY)', () => {
    expect(() =>
      validateStripeStartupPolicyOrThrow({
        nodeEnv: 'development',
        secretKey: '',
        requireStripeInProduction: true,
      }),
    ).not.toThrow();
  });

  it('fail-closes production boot when required and secret missing', () => {
    expect(() =>
      validateStripeStartupPolicyOrThrow({
        nodeEnv: 'production',
        secretKey: '',
        requireStripeInProduction: true,
      }),
    ).toThrow(StripeStartupPolicyViolationError);

    try {
      validateStripeStartupPolicyOrThrow({
        nodeEnv: 'production',
        secretKey: '',
        requireStripeInProduction: true,
      });
    } catch (err) {
      expect(err).toBeInstanceOf(StripeStartupPolicyViolationError);
      expect((err as StripeStartupPolicyViolationError).code).toBe(
        STRIPE_STARTUP_POLICY_ERROR.REQUIRED_IN_PRODUCTION,
      );
    }
  });

  it('passes when production requires Stripe and secret is set', () => {
    expect(() =>
      validateStripeStartupPolicyOrThrow({
        nodeEnv: 'production',
        secretKey: 'sk_live_abc',
        requireStripeInProduction: true,
      }),
    ).not.toThrow();
  });
});