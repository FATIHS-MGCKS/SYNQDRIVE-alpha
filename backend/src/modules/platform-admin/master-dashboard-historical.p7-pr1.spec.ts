import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'path';
import {
  MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE,
  MASTER_DASHBOARD_HISTORICAL_FACT_CONTRACT_VERSION,
} from '../../synq/master-dashboard/historical/master-dashboard-historical.config';
import { assertMasterDashboardHistoricalFactWriterEnabled } from '../../synq/master-dashboard/historical/master-dashboard-historical-writer.guard';
import {
  assertObservedAtUtcIsUtcInstant,
  normalizeHistoricalFactRecordV1,
  validateMasterDashboardHistoricalFactRecordV1,
} from '../../synq/master-dashboard/historical/master-dashboard-historical-fact.validation';

const repoRoot = join(process.cwd(), '..');

function readJson(relativeFromRepoRoot: string): unknown {
  return JSON.parse(readFileSync(join(repoRoot, relativeFromRepoRoot), 'utf8')) as unknown;
}

describe('Master Dashboard P7-PR1 historical schema expand', () => {
  const fixture = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/historical-fact-record.v1.json',
  );

  it('P7-HIS-01: historical fact contract fixture validates and normalizes UTC + reporting TZ default', () => {
    expect(validateMasterDashboardHistoricalFactRecordV1(fixture)).toBe(true);
    const normalized = normalizeHistoricalFactRecordV1(fixture as never);
    expect(normalized.reportingTimeZone).toBe(MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE);
    expect(normalized.observedAtUtc).toBe('2026-12-16T00:00:00.000Z');
    assertObservedAtUtcIsUtcInstant(normalized.observedAtUtc);
  });

  it('P7-HIS-01: rejects non-UTC Z suffix observedAtUtc', () => {
    expect(() =>
      assertObservedAtUtcIsUtcInstant('2026-12-16T01:00:00+01:00'),
    ).toThrow(/UTC Z suffix/);
  });

  it('P7-MIG-02: historical fact writer is fail-closed without contract enable flag', () => {
    const env = { ...process.env };
    delete env.MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED;
    expect(() => assertMasterDashboardHistoricalFactWriterEnabled(env)).toThrow(
      MASTER_DASHBOARD_HISTORICAL_FACT_CONTRACT_VERSION,
    );
    expect(() =>
      assertMasterDashboardHistoricalFactWriterEnabled({
        ...env,
        MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '0',
      }),
    ).toThrow();
    expect(() =>
      assertMasterDashboardHistoricalFactWriterEnabled({
        ...env,
        MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1',
      }),
    ).not.toThrow();
  });

  const migrateLive = process.env.MASTER_DASHBOARD_HISTORICAL_P7_PR1_MIGRATE_INTEGRATION === '1';
  (migrateLive ? it : it.skip)(
    'P7-MIG-01: expand migration applies on empty and seeded ephemeral PostgreSQL',
    () => {
      execSync('bash scripts/test/master-dashboard-historical-p7-pr1-migration-ephemeral.sh', {
        cwd: process.cwd(),
        stdio: 'inherit',
        env: process.env,
      });
    },
    300_000,
  );

  it('P7-PR1 migrate npm script is registered', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    expect(pkg.scripts?.['test:master-dashboard-p7-pr1-migrate']).toMatch(
      /master-dashboard-historical-p7-pr1-migration-ephemeral/,
    );
  });
});