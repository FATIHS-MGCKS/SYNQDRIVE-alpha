import {
  buildHmTelemetryScalarPatch,
  isStaleHmTelemetryEvent,
  mergeHmTelemetryRawSignals,
} from './high-mobility-telemetry-current-state.logic';
import type { HmNormalizedTelemetryDto } from './dto/high-mobility.dto';

describe('high-mobility-telemetry-current-state.logic', () => {
  it('detects stale event-time', () => {
    const existing = new Date('2026-01-02T10:00:00.000Z');
    const incoming = new Date('2026-01-02T09:59:00.000Z');
    expect(isStaleHmTelemetryEvent(incoming, existing)).toBe(true);
    expect(isStaleHmTelemetryEvent(new Date('2026-01-02T10:01:00.000Z'), existing)).toBe(false);
    expect(isStaleHmTelemetryEvent(incoming, null)).toBe(false);
  });

  it('merges raw capability groups additively', () => {
    expect(mergeHmTelemetryRawSignals({ a: 1 }, { b: 2 })).toEqual({ a: 1, b: 2 });
  });

  it('preserves existing scalars when normalized partial is null', () => {
    const normalized = {
      messageId: 'm1',
      vin: 'VIN1',
      hmVehicleId: null,
      topic: 't',
      messageTimestamp: new Date().toISOString(),
      latitude: null,
      longitude: null,
      speedKmh: 42,
      ignitionOn: null,
      odometerId: null,
      fuelLevelPercent: null,
      batteryVoltage: null,
      engineCoolantTemperatureC: null,
      rawSignals: {},
    } as HmNormalizedTelemetryDto;

    const patch = buildHmTelemetryScalarPatch(normalized, { latitude: 1.1, ignitionOn: true });
    expect(patch.latitude).toBe(1.1);
    expect(patch.speedKmh).toBe(42);
    expect(patch.ignitionOn).toBe(true);
  });
});