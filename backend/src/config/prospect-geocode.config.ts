import { registerAs } from '@nestjs/config';
import {
  isStorageCompatibleGeocodeEndpoint,
  prospectForwardGeocodeEndpointBase,
} from '@modules/prospects/geocode/prospect-forward-geocode.util';

const SECONDS_PER_DAY = 86_400;

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw == null || raw.trim() === '') return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

/** Explicit `ENV=true` only — default **false** (Owner HOLD: temporary Mapbox geocoding must not run unless opted in). */
function envExplicitTrue(name: string): boolean {
  return (process.env[name] ?? '').trim().toLowerCase() === 'true';
}

/** PRS-OP-014 — forward geocode Redis cache (platform-global prospects namespace). */
export default registerAs('prospectGeocode', () => {
  const workerEnabled = envExplicitTrue('PRS_GEOCODE_WORKER_ENABLED');
  const storageCompatibleAuthorized = envExplicitTrue(
    'PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED',
  );
  const endpointStorageCompatible = isStorageCompatibleGeocodeEndpoint(
    prospectForwardGeocodeEndpointBase(),
  );
  const pipelineEnabled =
    workerEnabled && storageCompatibleAuthorized && endpointStorageCompatible;
  const ttlDays = intEnv('PRS_GEOCODE_CACHE_TTL_DAYS', 30);
  const cacheExplicitlyDisabled =
    (process.env.PRS_GEOCODE_CACHE_ENABLED ?? '').trim().toLowerCase() === 'false';
  const cacheEnabled = pipelineEnabled && !cacheExplicitlyDisabled && ttlDays > 0;

  return {
    workerEnabled,
    storageCompatibleAuthorized,
    endpointStorageCompatible,
    pipelineEnabled,
    cacheEnabled,
    cacheTtlSeconds: cacheEnabled ? ttlDays * SECONDS_PER_DAY : 0,
    jobAttempts: Math.max(1, intEnv('PRS_GEOCODE_JOB_ATTEMPTS', 3)),
  };
});