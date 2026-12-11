import { readFileSync } from 'fs';
import { join } from 'path';

function read(relativePath: string) {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

describe('P2 pricebook phase boundaries', () => {
  it('keeps P3 draft deletion HTTP route outside P3-PR1 scope', () => {
    const p2Migration = read(
      'prisma/migrations/20261208110000_billing_pricebook_p2_integrity_atomicity/migration.sql',
    );

    expect(p2Migration).not.toMatch(/next_price_version_number|cancelled_at/);
  });

  it('registers P3 monotonic counter schema without P3 cancellation marker', () => {
    const schema = read('prisma/schema.prisma');
    const p3Migration = read(
      'prisma/migrations/20261209103000_billing_pricebook_p3_version_counters/migration.sql',
    );
    const authority = read('src/modules/billing/pricebook-mutation-authority.service.ts');

    expect(schema).toContain('billing_price_book_version_counters');
    expect(p3Migration).toContain('billing_price_book_version_counters');
    expect(p3Migration).not.toContain('cancelled_at');
    expect(authority).toContain('billing_price_book_version_counters');
    expect(authority).not.toMatch(
      /versions\.reduce\(\(max, row\) => Math\.max\(max, row\.version_number\), 0\) \+ 1/,
    );
  });

  it('registers P3-PR3 scheduled cancellation without P3 HTTP draft delete', () => {
    const controller = read('src/modules/billing/billing.controller.ts');
    const p3CancelMigration = read(
      'prisma/migrations/20261209140000_billing_pricebook_p3_scheduled_cancellation/migration.sql',
    );
    const authority = read('src/modules/billing/pricebook-mutation-authority.service.ts');

    expect(controller).toContain('cancel-scheduled');
    expect(p3CancelMigration).toContain('cancelled_at');
    expect(authority).toContain('cancelScheduledPriceVersion');
    expect(authority).toContain('deleteDraftVersion');
  });

  it('enables P4-PR3 guarded HTTP draft delete (phase boundary rewrite)', () => {
    const controller = read('src/modules/billing/billing.controller.ts');
    expect(controller).toMatch(/@Delete\(['"]admin\/billing\/price-versions\/:versionId['"]\)/);
    expect(controller).toContain('PRICE_VERSION_DELETE_NOT_ENABLED');
  });

  it('removes P7 legacy PATCH and PUT tiers HTTP adapters (LEGACY-REMOVED-P7)', () => {
    const controller = read('src/modules/billing/billing.controller.ts');
    expect(controller).not.toMatch(/@Patch\(['"]admin\/billing\/price-versions\/:versionId['"]\)/);
    expect(controller).not.toMatch(/@Put\(['"]admin\/billing\/price-versions\/:versionId\/tiers['"]\)/);
    expect(controller).toContain("@Put('admin/billing/price-versions/:versionId/draft')");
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
