import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('tenant payment methods client (SUB-P2-PR-043)', () => {
  it('does not call SetupIntent Stripe routes in orchestration client', () => {
    const billingDir = resolve(import.meta.dirname);
    const clientSource = readFileSync(resolve(billingDir, 'tenant-payment-methods.client.ts'), 'utf8');
    const portalSource = readFileSync(resolve(billingDir, 'use-tenant-billing-portal.ts'), 'utf8');
    expect(clientSource).not.toContain('orgStripeSetupIntent');
    expect(clientSource).not.toContain('setup-intent');
    expect(portalSource).not.toContain('orgStripeSetupIntent');
    expect(portalSource).toContain('createTenantCustomerPortalSession');
  });
});