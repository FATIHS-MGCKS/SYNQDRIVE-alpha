import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

function read(relativePath: string) {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

function listBillingSources(): string[] {
  const root = join(process.cwd(), 'src/modules/billing');
  const paths: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        paths.push(full);
      }
    }
  };
  walk(root);
  return paths;
}

describe('P3-PR4 draft delete admission boundaries', () => {
  it('keeps HTTP DELETE disabled while exposing deleteDraftVersion on the authority only', () => {
    const controller = read('src/modules/billing/billing.controller.ts');
    const service = read('src/modules/billing/pricebook.service.ts');
    const authority = read('src/modules/billing/pricebook-mutation-authority.service.ts');

    expect(controller).not.toMatch(/@Delete\(['"]admin\/billing\/price-versions\/:versionId/);
    expect(service).toContain('deleteDraftVersion');
    expect(authority).toContain('PRICE_VERSION_DRAFT_DELETED');
    expect(authority).toContain('async deleteDraftVersion');
  });

  it('does not wire deleteDraftVersion into HTTP, module providers, or background workers', () => {
    const allowed = new Set([
      'pricebook.service.ts',
      'pricebook-mutation-authority.service.ts',
    ]);
    const offenders = listBillingSources().filter((absolute) => {
      const name = absolute.split('/').pop() ?? '';
      if (allowed.has(name) || /\.(spec|integration\.spec)\.ts$/.test(name)) {
        return false;
      }
      return readFileSync(absolute, 'utf8').includes('deleteDraftVersion');
    });
    expect(offenders).toEqual([]);
    expect(read('src/modules/billing/billing.module.ts')).not.toContain('deleteDraftVersion');
    expect(read('src/modules/billing/billing.controller.ts')).not.toContain('deleteDraftVersion');
  });
});