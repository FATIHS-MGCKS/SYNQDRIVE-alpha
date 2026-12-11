import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), 'utf8');
}

describe('P6-PR3 scheduling + Stripe catalog UX contract', () => {
  it('wires cancel-scheduled and publish effectiveFrom on the admin API client', () => {
    const api = read('frontend/src/lib/api.ts');
    expect(api).toContain('cancelScheduledPriceVersion');
    expect(api).toContain('/cancel-scheduled');
    expect(api).toContain('effectiveFrom');
  });

  it('implements RC-6 publish modal and F07 cancel-scheduled UX', () => {
    const modal = read('frontend/src/master/components/billing/BillingPublishModal.tsx');
    const tab = read('frontend/src/master/components/billing/BillingPricingTab.tsx');
    expect(modal).toContain('FormDialog');
    expect(modal).toContain('master.billing.pricing.publish.');
    expect(tab).toContain('cancelScheduledPriceVersion');
    expect(tab).toContain('master.billing.pricing.schedule.cancel.');
  });

  it('implements Stripe catalog admission UX (S-2/S-3/OWN-06)', () => {
    const tab = read('frontend/src/master/components/billing/BillingPricingTab.tsx');
    const subTabBar = read('frontend/src/master/components/billing/MasterPricingSubTabBar.tsx');
    const admission = read('frontend/src/master/components/billing/master-pricing-stripe-admission.ts');
    expect(subTabBar).toContain('master.billing.pricing.tabs.catalogSync');
    expect(tab).toContain('master-pricing-stripe-runtime-banner');
    expect(tab).toContain('master.billing.pricing.stripe.retrySync');
    expect(admission).toContain('isStripeModeRuntimeAligned');
    expect(admission).toContain('isCatalogVersionMappable');
  });
});