import type { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import type { ResilienceStatusDto } from '../../../../synq/platform-operational-status/dashboard-projection.types';

const BACKUP_OK_MAX_AGE_MS = 26 * 60 * 60 * 1000;
const BACKUP_CRITICAL_MAX_AGE_MS = 72 * 60 * 60 * 1000;

/** Read-only resilience snapshot for Master Dashboard read-model (no PlatformDashboardService import). */
export function readMasterDashboardResilienceStatus(
  config: ConfigService,
  now: Date = new Date(),
): ResilienceStatusDto {
  const jsonPath = config.get<string>('SYNQDRIVE_RESILIENCE_STATUS_JSON');
  if (jsonPath) {
    try {
      const raw = fs.readFileSync(jsonPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ResilienceStatusDto>;
      return normalizeResilience(parsed, now, 'json');
    } catch {
      /* fall through */
    }
  }

  const promPath =
    config.get<string>('SYNQDRIVE_BACKUP_PROM_TEXTFILE') ??
    '/opt/synqdrive/shared/node-exporter-textfile/synqdrive_backup.prom';

  const pgTs = readPrometheusGauge(promPath, 'synqdrive_backup_last_success_timestamp');
  if (pgTs != null) {
    const lastSuccessAt = new Date(pgTs * 1000).toISOString();
    const ageMs = now.getTime() - pgTs * 1000;
    const pgStatus = backupAgeStatus(ageMs);
    const restoreStatus = 'unknown' as const;
    const overall =
      pgStatus === 'failed'
        ? 'critical'
        : pgStatus === 'stale'
          ? 'warning'
          : restoreStatus === 'unknown'
            ? 'unknown'
            : 'healthy';
    return {
      generatedAt: now.toISOString(),
      overall,
      postgres: { lastSuccessAt, status: pgStatus },
      clickhouse: { lastSuccessAt: null, status: 'unknown' },
      offsite: { lastSyncAt: null, status: 'unknown' },
      restoreValidation: { lastRunAt: null, status: restoreStatus },
      source: 'prometheus_textfile',
    };
  }

  return {
    generatedAt: now.toISOString(),
    overall: 'unknown',
    postgres: { lastSuccessAt: null, status: 'unknown' },
    clickhouse: { lastSuccessAt: null, status: 'unknown' },
    offsite: { lastSyncAt: null, status: 'unknown' },
    restoreValidation: { lastRunAt: null, status: 'unknown' },
    source: 'none',
  };
}

function normalizeResilience(
  parsed: Partial<ResilienceStatusDto>,
  now: Date,
  source: ResilienceStatusDto['source'],
): ResilienceStatusDto {
  return {
    generatedAt: parsed.generatedAt ?? now.toISOString(),
    overall: parsed.overall ?? 'unknown',
    postgres: parsed.postgres ?? { lastSuccessAt: null, status: 'unknown' },
    clickhouse: parsed.clickhouse ?? { lastSuccessAt: null, status: 'unknown' },
    offsite: parsed.offsite ?? { lastSyncAt: null, status: 'unknown' },
    restoreValidation: parsed.restoreValidation ?? { lastRunAt: null, status: 'unknown' },
    source,
  };
}

function readPrometheusGauge(filePath: string, metricName: string): number | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath, 'utf8');
    const line = content.split('\n').find((l) => l.startsWith(metricName) && !l.startsWith('#'));
    if (!line) return null;
    const value = Number.parseFloat(line.split(/\s+/).pop() ?? '');
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function backupAgeStatus(ageMs: number): 'ok' | 'stale' | 'failed' {
  if (ageMs <= BACKUP_OK_MAX_AGE_MS) return 'ok';
  if (ageMs <= BACKUP_CRITICAL_MAX_AGE_MS) return 'stale';
  return 'failed';
}