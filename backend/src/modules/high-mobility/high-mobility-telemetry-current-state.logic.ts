import type { HmNormalizedTelemetryDto } from './dto/high-mobility.dto';

export function isStaleHmTelemetryEvent(incomingEventAt: Date, existingLastEventAt: Date | null | undefined): boolean {
  if (!existingLastEventAt) return false;
  return incomingEventAt.getTime() < existingLastEventAt.getTime();
}

export function mergeHmTelemetryRawSignals(
  previous: Record<string, unknown> | null | undefined,
  delta: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  return { ...(previous ?? {}), ...(delta ?? {}) };
}

export type HmTelemetryScalarPatch = {
  latitude?: number;
  longitude?: number;
  speedKmh?: number;
  ignitionOn?: boolean;
  odometerKm?: number;
  fuelLevelPercent?: number;
  batteryVoltage?: number;
};

/** Apply partial MQTT normalization onto existing scalars (null = leave prior value). */
export function buildHmTelemetryScalarPatch(
  normalized: HmNormalizedTelemetryDto,
  existing: HmTelemetryScalarPatch | null | undefined,
): HmTelemetryScalarPatch {
  const pick = <T>(next: T | null, prev: T | undefined): T | undefined =>
    next !== null && next !== undefined ? next : prev;

  return {
    latitude: pick(normalized.latitude, existing?.latitude),
    longitude: pick(normalized.longitude, existing?.longitude),
    speedKmh: pick(normalized.speedKmh, existing?.speedKmh),
    ignitionOn: pick(normalized.ignitionOn, existing?.ignitionOn),
    odometerKm: pick(normalized.odometerId, existing?.odometerKm),
    fuelLevelPercent: pick(normalized.fuelLevelPercent, existing?.fuelLevelPercent),
    batteryVoltage: pick(normalized.batteryVoltage, existing?.batteryVoltage),
  };
}