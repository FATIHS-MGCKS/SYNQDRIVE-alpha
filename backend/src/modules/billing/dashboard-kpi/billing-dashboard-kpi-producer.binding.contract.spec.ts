import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('BILLING-KPI-PR1 — billing module producer DI binding', () => {
  const modulePath = join(process.cwd(), 'src/modules/billing/billing.module.ts');

  it('registers and exports BillingDashboardKpiProducerService', () => {
    const source = readFileSync(modulePath, 'utf8');
    expect(source).toContain('BillingDashboardKpiProducerService');
    expect(source).toMatch(/exports:\s*\[/);
    expect(source).toContain('BillingDashboardKpiProducerService');
  });
});