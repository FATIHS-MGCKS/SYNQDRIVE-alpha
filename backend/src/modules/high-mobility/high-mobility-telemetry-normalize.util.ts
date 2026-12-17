import type { HmNormalizedTelemetryDto } from './dto/high-mobility.dto';
import { extractHmSignalValue, resolveHmSignalEntry } from './high-mobility-mqtt-payload.util';

/** Shared MQTT V2 → staging DTO mapping (Telemetry-APP ingestion + P4-A contract tests). */
export function normalizeHmMqttTelemetryPayload(
  messageId: string,
  vin: string | null,
  hmVehicleId: string | null,
  topic: string,
  messageTimestamp: Date,
  payload: Record<string, unknown>,
): HmNormalizedTelemetryDto {
  const props = (payload?.data ?? payload?.properties ?? {}) as Record<string, unknown>;
  const getEntry = (keys: string[]): unknown => {
    for (const k of keys) {
      const entry = resolveHmSignalEntry(payload, k);
      if (entry !== null && entry !== undefined) return entry;
    }
    return null;
  };
  const getVal = (keys: string[]): unknown => extractHmSignalValue(getEntry(keys));
  const getNum = (keys: string[]): number | null => {
    const v = getVal(keys);
    if (v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const locationVal = getVal([
    'vehicle_location.get.coordinates',
    'vehicle_location.coordinates',
    'location.get.location',
    'location',
  ]);
  const latitude =
    locationVal && typeof locationVal === 'object'
      ? Number((locationVal as Record<string, unknown>).latitude ?? (locationVal as Record<string, unknown>).lat ?? NaN)
      : NaN;
  const longitude =
    locationVal && typeof locationVal === 'object'
      ? Number((locationVal as Record<string, unknown>).longitude ?? (locationVal as Record<string, unknown>).lng ?? NaN)
      : NaN;

  return {
    messageId,
    vin: vin ?? '',
    hmVehicleId,
    topic,
    messageTimestamp: messageTimestamp.toISOString(),
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    speedKmh: getNum([
      'vehicle_status.get.speed',
      'vehicle_speed.get.vehicle_speed',
      'vehicle_speed',
    ]),
    ignitionOn: (() => {
      const v = getVal([
        'vehicle_status.get.ignition',
        'ignition.get.status',
        'ignition.status',
        'ignition_status',
      ]);
      if (v === null || v === undefined) return null;
      if (typeof v === 'boolean') return v;
      if (typeof v === 'string') return ['on', 'true', 'accessory', 'running'].includes(v.toLowerCase());
      return Boolean(v);
    })(),
    odometerId: getNum([
      'diagnostics.get.odometer',
      'odometer.get.mileage',
      'odometer.mileage',
      'odometer',
    ]),
    fuelLevelPercent: getNum([
      'diagnostics.get.fuel_level',
      'fueling.get.fuel_level',
      'fueling.fuel_level',
      'fuel_level',
    ]),
    batteryVoltage: getNum([
      'diagnostics.get.battery_voltage',
      'diagnostics.battery_voltage',
      'battery_voltage',
    ]),
    engineCoolantTemperatureC: getNum([
      'diagnostics.get.engine_coolant_temperature',
      'diagnostics.engine_coolant_temperature',
      'engine_coolant_temperature',
    ]),
    rawSignals: props,
  };
}