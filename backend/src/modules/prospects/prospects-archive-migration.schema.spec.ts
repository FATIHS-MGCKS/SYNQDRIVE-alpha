import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const BACKEND_ROOT = path.join(__dirname, '../../..');
const MIGRATION_PATH = path.join(
  BACKEND_ROOT,
  'prisma/migrations/20261224103000_prs_p3_u004_f2_prospect_archive_columns/migration.sql',
);

describe('PRS-U-P3-004-F2 prospect archive migration safety', () => {
  it('passes prisma validate', () => {
    const output = execSync('npm run prisma:validate', {
      cwd: BACKEND_ROOT,
      encoding: 'utf8',
      env: {
        ...process.env,
        DATABASE_URL:
          process.env.DATABASE_URL ??
          'postgresql://synqdrive:synqdrive@localhost:5432/synqdrive',
      },
    });
    expect(output).toContain('valid');
  });

  it('migration is additive-only (no destructive DDL)', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    expect(sql).toContain('archived_at');
    expect(sql).toContain('archived_by_user_id');
    expect(sql).toContain('prospects_archived_at_idx');
    expect(sql).not.toMatch(/\bDROP\s+(TABLE|COLUMN)\b/i);
  });
});