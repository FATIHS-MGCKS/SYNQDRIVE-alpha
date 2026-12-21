import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('billing Stripe admin push workflow (ACC-F020-PUSH-WORKFLOW)', () => {
  it('documents pull vs push admin routes on billing.controller', () => {
    const source = readFileSync(
      resolve(__dirname, 'billing.controller.ts'),
      'utf8',
    );
    expect(source).toMatch(/admin\/billing\/organizations\/:orgId\/sync-stripe/);
    expect(source).toMatch(/admin\/billing\/organizations\/:orgId\/push-stripe/);
    expect(source).toMatch(/BILLING_STRIPE_PUSH_WORKFLOW/);
    expect(source).toMatch(/STRIPE_MIRROR_PULL|pushOrganizationStripe/);
  });

  it('stripe-prepared exposes direction contract for pull and push', () => {
    const source = readFileSync(resolve(__dirname, 'stripe-prepared.service.ts'), 'utf8');
    expect(source).toContain("direction: 'pull'");
    expect(source).toContain("direction: 'push'");
    expect(source).toContain('SUBSCRIPTION_ORCHESTRATOR_PUSH');
  });
});