import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), 'utf8');
}

describe('P6-PR2 tier editor / delete UX contract', () => {
  it('exposes deletion eligibility on version usage API', () => {
    const service = read('backend/src/modules/billing/pricebook.service.ts');
    expect(service).toContain('deletion:');
    expect(service).toContain('deletionEligible');
  });

  it('wires draft delete HTTP on the admin billing API client', () => {
    const api = read('frontend/src/lib/api.ts');
    expect(api).toContain('deleteDraftPriceVersion');
  });

  it('implements dirty guard and confirm dialogs in master pricing tab', () => {
    const tab = read('frontend/src/master/components/billing/BillingPricingTab.tsx');
    const draftModel = read('frontend/src/master/components/billing/master-pricebook-draft-model.ts');
    expect(draftModel).toContain('arePricebookDraftFormsEqual');
    expect(tab).toContain('beforeunload');
    expect(tab).toContain('master.billing.pricing.delete.');
    expect(tab).toContain('master.billing.pricing.archive.');
  });
});