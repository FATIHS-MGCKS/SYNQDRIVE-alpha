import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const billingTabPath = resolve(
  import.meta.dirname,
  '../rental/components/billing/BillingTab.tsx',
);

describe('tenant BillingTab invoice query perf (SUB-P2-PR-046 / SUB-F-010)', () => {
  it('uses a single useBillingInvoices hook for list and last-paid snippet', () => {
    const source = readFileSync(billingTabPath, 'utf8');
    const matches = source.match(/useBillingInvoices\(/g);
    expect(matches?.length).toBe(1);
    expect(source).toContain("invoice.status === 'PAID'");
    expect(source).toContain('tenantBilling.shell.title');
  });
});