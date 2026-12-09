import { readFileSync } from 'fs';
import { join } from 'path';

function read(relativePath: string) {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

describe('P3-PR3 scheduled cancellation schema', () => {
  it('registers cancelled_at and v4 effective-window guards', () => {
    const schema = read('prisma/schema.prisma');
    const migration = read(
      'prisma/migrations/20261209140000_billing_pricebook_p3_scheduled_cancellation/migration.sql',
    );

    expect(schema).toContain('cancelledAt');
    expect(migration).toContain('cancelled_at');
    expect(migration).toContain('billing_guard_effective_windows_v4');
    expect(migration).toContain('billing_guard_published_price_version_v4');
    expect(migration).toContain('billing_guard_cancelled_at_immutable_v1');
  });
});