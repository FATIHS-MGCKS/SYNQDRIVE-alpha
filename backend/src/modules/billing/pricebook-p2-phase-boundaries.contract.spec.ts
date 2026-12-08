import { readFileSync } from 'fs';
import { join } from 'path';

function read(relativePath: string) {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

describe('P2 pricebook phase boundaries', () => {
  it('keeps P3 draft deletion and monotonic counter outside P2', () => {
    const controller = read('src/modules/billing/billing.controller.ts');
    const schema = read('prisma/schema.prisma');
    const migration = read(
      'prisma/migrations/20261208110000_billing_pricebook_p2_integrity_atomicity/migration.sql',
    );

    expect(controller).not.toMatch(/@Delete\(['"]admin\/billing\/price-versions\/:versionId/);
    expect(schema).not.toMatch(/nextPriceVersionNumber|next_version_number/);
    expect(migration).not.toMatch(/next_price_version_number|cancelled_at/);
  });

  it('keeps P5 Stripe provider writes and payload-v2 consumer activation outside P2', () => {
    const authority = read('src/modules/billing/pricebook-mutation-authority.service.ts');
    const moduleSource = read('src/modules/billing/billing.module.ts');

    expect(authority).not.toMatch(
      /stripe\.(prices|products|subscriptions)\.(create|update|del|archive|cancel)/,
    );
    expect(moduleSource).not.toContain('BillingStripeCatalogSyncWorker');
    expect(authority).toContain('P2 protocol isolation: no delivery row is created');
  });

  it('keeps the existing PostgreSQL workflow as the single mandatory P2 gate', () => {
    const packageJson = read('package.json');
    const workflow = read('../.github/workflows/pricebook-publish-postgres-ci.yml');

    expect(packageJson).toContain('pricebook-p2-atomicity.postgres.integration');
    expect(packageJson).toContain('pricebook-p2-controller.contract');
    expect(packageJson).toContain('pricebook-p2-iam-mfa.http-security');
    expect(workflow).toContain('scripts/test/pricebook-publish-postgres-ci.sh');
  });
});
