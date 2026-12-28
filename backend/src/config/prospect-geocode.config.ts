import { registerAs } from '@nestjs/config';

const SECONDS_PER_DAY = 86_400;

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw == null || raw.trim() === '') return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

/** PRS-OP-014 — forward geocode Redis cache (platform-global prospects namespace). */
export default registerAs('prospectGeocode', () => {
  const ttlDays = intEnv('PRS_GEOCODE_CACHE_TTL_DAYS', 30);
  const cacheExplicitlyDisabled =
    (process.env.PRS_GEOCODE_CACHE_ENABLED ?? '').trim().toLowerCase() === 'false';
  const cacheEnabled = !cacheExplicitlyDisabled && ttlDays > 0;

  return {
    cacheEnabled,
    cacheTtlSeconds: cacheEnabled ? ttlDays * SECONDS_PER_DAY : 0,
    workerEnabled: (process.env.PRS_GEOCODE_WORKER_ENABLED ?? 'true').trim().toLowerCase() !== 'false',
    jobAttempts: Math.max(1, intEnv('PRS_GEOCODE_JOB_ATTEMPTS', 3)),
  };
});