import { readFileSync } from 'fs';
import { join } from 'path';

function read(relativePath: string) {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

describe('P4-PR3 safe DELETE enablement (contract)', () => {
  it('registers HTTP DELETE behind runtime attestation', () => {
    const controller = read('src/modules/billing/billing.controller.ts');
    const attestation = read('src/modules/billing/pricebook-safe-delete-runtime-attestation.service.ts');
    expect(controller).toMatch(/@Delete\(['"]admin\/billing\/price-versions\/:versionId['"]\)/);
    expect(controller).toContain('deleteDraftPriceVersion');
    expect(controller).toContain('PricebookSafeDeleteRuntimeAttestationService');
    expect(controller).toContain('PRICE_VERSION_DELETE_NOT_ENABLED');
    expect(attestation).toContain('billing_guard_draft_price_version_delete_v1');
    expect(attestation).toContain('billing_price_version_guard_references');
  });

  it('wires attestation provider in billing module', () => {
    const moduleSource = read('src/modules/billing/billing.module.ts');
    expect(moduleSource).toContain('PricebookSafeDeleteRuntimeAttestationService');
  });
});