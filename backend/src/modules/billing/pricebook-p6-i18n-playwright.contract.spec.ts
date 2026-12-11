import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), 'utf8');
}

describe('P6-PR4 i18n sweep + Playwright matrix contract', () => {
  it('uses translation keys for pricing tab sweep (no label helpers)', () => {
    const utils = read('frontend/src/master/components/billing/master-pricing.utils.ts');
    const tab = read('frontend/src/master/components/billing/BillingPricingTab.tsx');
    expect(utils).toContain('priceVersionDisplayStatusKey');
    expect(utils).not.toContain('priceVersionDisplayStatusLabel');
    expect(tab).toContain('master.billing.pricing.products.basePlans.title');
    expect(tab).toContain('master.billing.pricing.simulation.start');
  });

  it('registers Playwright P6 pricebook suite and npm script', () => {
    const pkg = read('frontend/package.json');
    const workflow = read('.github/workflows/vehicle-detail-production-readiness.yml');
    expect(pkg).toContain('test:billing:pricebook:p6:e2e');
    expect(pkg).toContain('billing-pricebook-p6-pricing.spec.ts');
    expect(workflow).toContain('playwright-billing-pricebook-p6');
  });

  it('extends nine-locale pricing dictionaries', () => {
    for (const loc of ['en', 'de', 'pl', 'fr', 'cs', 'nl', 'es', 'tr', 'it']) {
      const ext = read(`frontend/src/i18n/translations/master.billing.pricing.extensions.${loc}.ts`);
      const file = read(`frontend/src/i18n/translations/master.billing.pricing.${loc}.ts`);
      expect(ext).toContain('master.billing.pricing.bookPicker.title');
      expect(file).toContain(`master.billing.pricing.extensions.${loc}`);
    }
  });
});