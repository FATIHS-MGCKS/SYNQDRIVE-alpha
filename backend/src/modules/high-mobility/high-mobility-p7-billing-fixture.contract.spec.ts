/**
 * HM-P7 — Billing Stripe sandbox fixtures remain offline / test-mode for repository proofs.
 */
import { BILLING_STRIPE_SANDBOX_SCENARIOS } from '@modules/billing/billing-stripe-sandbox.matrix';
import { loadStripeSandboxFixture } from '@modules/billing/stripe-sandbox.fixture.util';

describe('HM-P7 billing fixture contract (BI-04 fixture class)', () => {
  it('P7-BILL-FIX-01 fixture-backed scenarios expose livemode:false payloads', () => {
    const withFixture = BILLING_STRIPE_SANDBOX_SCENARIOS.filter((s) => s.fixture);
    expect(withFixture.length).toBeGreaterThan(0);
    for (const scenario of withFixture) {
      const fixture = loadStripeSandboxFixture(scenario.fixture!);
      expect(fixture.livemode).toBe(false);
    }
  });
});