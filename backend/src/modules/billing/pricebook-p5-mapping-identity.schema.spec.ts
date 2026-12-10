import * as fs from 'fs';
import * as path from 'path';

const BACKEND_ROOT = path.join(__dirname, '../../..');
const MIGRATION_PATH = path.join(
  BACKEND_ROOT,
  'prisma/migrations/20261210100000_billing_pricebook_p5_mapping_account_identity/migration.sql',
);

describe('P5-PR1 mapping account identity migration', () => {
  it('backfills historic rows as UNVERIFIED and retargets uniqueness', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    expect(sql).toContain('"stripe_account_id"');
    expect(sql).toContain("'UNVERIFIED'");
    expect(sql).toContain(
      'billing_stripe_catalog_mappings_price_version_id_stripe_mode_stripe_account_id_key',
    );
    expect(sql).toContain(
      'billing_stripe_catalog_mappings_stripe_price_id_stripe_mode_stripe_account_id_key',
    );
    expect(sql).toContain(
      'DROP INDEX IF EXISTS "billing_stripe_catalog_mappings_price_version_id_stripe_mode_key"',
    );
  });
});