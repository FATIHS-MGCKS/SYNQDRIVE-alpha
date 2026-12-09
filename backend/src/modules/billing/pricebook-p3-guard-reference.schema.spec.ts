import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const BACKEND_ROOT = path.join(__dirname, '../../..');
const SCHEMA_PATH = path.join(BACKEND_ROOT, 'prisma/schema.prisma');
const MIGRATION_PATH = path.join(
  BACKEND_ROOT,
  'prisma/migrations/20261209120000_billing_pricebook_p3_commercial_reference_integrity/migration.sql',
);

describe('P3 commercial reference integrity schema', () => {
  it('passes prisma validate', () => {
    const output = execSync('npm run prisma:validate', {
      cwd: BACKEND_ROOT,
      encoding: 'utf8',
      env: {
        ...process.env,
        DATABASE_URL:
          process.env.DATABASE_URL ?? 'postgresql://synqdrive:synqdrive@localhost:5432/synqdrive',
      },
    });
    expect(output).toContain('valid');
  });

  it('defines guard reference model and RESTRICT commercial relations', () => {
    const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
    expect(schema).toContain('model BillingPriceVersionGuardReference');
    expect(schema).toContain('BillingPriceVersionGuardReferenceKind');
    expect(schema).toMatch(
      /model BillingSubscription[\s\S]*?priceVersion[\s\S]*?onDelete: Restrict/,
    );
    expect(schema).toMatch(
      /model BillingStripeCatalogMapping[\s\S]*?priceVersion[\s\S]*?onDelete: Restrict/,
    );
  });

  it('migration tightens FKs, backfills guard rows, and installs release/delete triggers', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    expect(sql).toContain('billing_price_version_guard_references');
    expect(sql).toContain('ON DELETE RESTRICT');
    expect(sql).toContain('billing_release_guard_on_outbox_v1');
    expect(sql).toContain('billing_guard_draft_price_version_delete_v1');
    expect(sql).toContain('OUTBOX_PARENT');
  });
});