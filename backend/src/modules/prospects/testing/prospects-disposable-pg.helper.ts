/**
 * Disposable PostgreSQL guardrails for PRS-U-P3-010 integration specs.
 *
 * RUN (example):
 *   PRS_P3_ADMIN_POSTGRES_INTEGRATION=1 DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/prs_p3_u010_local?schema=public \
 *     npx jest prospects-admin-crud.postgres.integration --runInBand
 */
export const PRS_P3_ADMIN_POSTGRES_OPT_IN = 'PRS_P3_ADMIN_POSTGRES_INTEGRATION';
export const LEGACY_DELETE_ARCHIVE_POSTGRES_OPT_IN =
  'PROSPECTS_DELETE_ARCHIVE_POSTGRES_INTEGRATION';

const DISPOSABLE_DB_PATTERN = /^prs_p3_[a-z0-9_]+$/;

export function isProspectsP3PostgresIntegrationEnabled(): boolean {
  if (!process.env.DATABASE_URL) {
    return false;
  }
  return (
    process.env[PRS_P3_ADMIN_POSTGRES_OPT_IN] === '1' ||
    process.env[LEGACY_DELETE_ARCHIVE_POSTGRES_OPT_IN] === '1'
  );
}

export function assertProspectsDisposablePg(): void {
  const url = process.env.DATABASE_URL ?? '';
  const lower = url.toLowerCase();
  if (
    lower.includes('srv1374778') ||
    lower.includes('app.synqdrive.eu') ||
    lower.includes('hstgr.cloud') ||
    lower.includes('mein-vps') ||
    lower.includes('production')
  ) {
    throw new Error('DATABASE_URL must not reference production-like hosts');
  }

  let host = '';
  try {
    host = new URL(url.replace(/^postgres:/, 'postgresql:')).hostname;
  } catch {
    throw new Error('DATABASE_URL must be a valid postgres URL');
  }

  const dbName = url.split('/').pop()?.split('?')[0] ?? '';
  if (!['127.0.0.1', 'localhost'].includes(host) || !DISPOSABLE_DB_PATTERN.test(dbName)) {
    throw new Error('DATABASE_URL must target disposable loopback prs_p3_* test DB');
  }
}