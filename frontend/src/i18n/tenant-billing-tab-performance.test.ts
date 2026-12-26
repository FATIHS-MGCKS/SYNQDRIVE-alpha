import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const billingTabPath = resolve(
  import.meta.dirname,
  '../rental/components/billing/BillingTab.tsx',
);

describe('tenant BillingTab invoice query perf (SUB-P2-PR-046 / SUB-F-010)', () => {
  it('defers invoices list fetch and uses a dedicated last-paid overview query', () => {
    const source = readFileSync(billingTabPath, 'utf8');
    expect(source).not.toContain('useBillingInvoices(');
    expect(source).toContain('LAST_PAID_INVOICE_QUERY');
    expect(source).toContain("status: 'PAID'");
    expect(source).toContain('invoicesTabActivated');
    expect(source).toContain('overview-last-paid:');
    expect(source).toContain('enabled: billingFetchEnabled && invoicesTabActivated');
    expect(source).toContain('enabled: billingFetchEnabled && subTab === \'overview\'');
    expect(source).toContain('tenantBilling.shell.title');
  });
});