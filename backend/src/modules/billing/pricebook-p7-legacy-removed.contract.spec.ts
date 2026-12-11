import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), 'utf8');
}

describe('P7-PR1 LEGACY-REMOVED-P7 route contract', () => {
  it('does not register legacy PATCH metadata-only or PUT tiers-only adapters', () => {
    const controller = read('backend/src/modules/billing/billing.controller.ts');
    expect(controller).not.toMatch(
      /@Patch\(['"]admin\/billing\/price-versions\/:versionId['"]\)/,
    );
    expect(controller).not.toMatch(
      /@Put\(['"]admin\/billing\/price-versions\/:versionId\/tiers['"]\)/,
    );
    expect(controller).not.toMatch(/patchPriceVersion\(/);
    expect(controller).not.toMatch(/replaceDraftTiers\(/);
  });

  it('keeps composite SaveDraft as the unified draft writer', () => {
    const controller = read('backend/src/modules/billing/billing.controller.ts');
    const authority = read('backend/src/modules/billing/pricebook-mutation-authority.service.ts');
    expect(controller).toContain("@Put('admin/billing/price-versions/:versionId/draft')");
    expect(controller).toContain('saveDraftPriceVersion');
    expect(authority).toContain('async saveDraftVersion(');
    expect(authority).not.toContain('patchDraftVersionLegacy');
    expect(authority).not.toContain('replaceDraftTiersLegacy');
  });
});