import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

function read(relative: string): string {
  return readFileSync(join(repoRoot, relative), 'utf8');
}

describe('P6-PR1 SaveDraft UI contract', () => {
  it('advertises mutation capabilities for frontend negotiation', () => {
    const controller = read('backend/src/modules/billing/billing.controller.ts');
    expect(controller).toContain('admin/billing/pricebooks/mutation-capabilities');
    expect(controller).toContain('compositeSaveDraft');
    expect(controller).toContain('draftDeleteHttp');
  });

  it('wires Master Admin composite save path in the frontend API client', () => {
    const api = read('frontend/src/lib/api.ts');
    expect(api).toContain('/admin/billing/price-versions/${versionId}/draft');
    expect(api).toContain('pricebookMutationCapabilities');
    expect(api).toContain('duplicatePriceVersion');
  });

  it('uses composite SaveDraft helper instead of tier-only PUT in pricing tab', () => {
    const tab = read('frontend/src/master/components/billing/BillingPricingTab.tsx');
    expect(tab).toContain('saveDraftPriceVersionComposite');
    expect(tab).not.toContain('void saveTiers');
    expect(tab).not.toContain('replacePriceTiers(');
  });
});