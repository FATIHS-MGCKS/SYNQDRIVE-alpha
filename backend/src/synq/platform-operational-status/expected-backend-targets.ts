import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ExpectedBackendTarget {
  instance: string;
  job: string;
  replicaId: string;
}

const CI_FIXTURE_RELATIVE = 'scripts/test/fixtures/prometheus/expected-backend-targets.json';

/** P3-COV-02: env JSON wins; CI uses checked-in fixture when env unset. */
export function resolveExpectedBackendTargets(
  envJson?: string | null,
  repoRoot?: string,
): ExpectedBackendTarget[] {
  if (envJson != null && envJson.trim().length > 0) {
    try {
      const parsed = JSON.parse(envJson) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isExpectedBackendTarget);
    } catch {
      return [];
    }
  }
  if (!repoRoot) return [];
  try {
    const raw = readFileSync(join(repoRoot, CI_FIXTURE_RELATIVE), 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isExpectedBackendTarget);
  } catch {
    return [];
  }
}

function isExpectedBackendTarget(value: unknown): value is ExpectedBackendTarget {
  if (value == null || typeof value !== 'object') return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.instance === 'string' &&
    typeof o.job === 'string' &&
    typeof o.replicaId === 'string'
  );
}