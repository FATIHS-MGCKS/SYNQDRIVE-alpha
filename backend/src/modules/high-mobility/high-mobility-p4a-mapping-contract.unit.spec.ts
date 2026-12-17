import * as fs from 'fs';
import * as path from 'path';

const backendRoot = path.resolve(__dirname, '../../..');
const packageJson = JSON.parse(
  fs.readFileSync(path.join(backendRoot, 'package.json'), 'utf8'),
) as { scripts?: Record<string, string> };
import {
  HM_P4A_PINNED_FIXTURE_IDS,
  HM_P4A_PINNED_MQTT_FIXTURES,
  HM_P4A_PINNED_NPM_SCRIPT,
} from './hm-p4a-schema-pin.manifest';
import { extractHmMqttJsonPreview } from './high-mobility-mqtt-payload.util';
import { normalizeHmMqttTelemetryPayload } from './high-mobility-telemetry-normalize.util';
import {
  assertHmTelemetryPersistenceIdentityScope,
  buildHmTelemetryProvenance,
} from './high-mobility-p4a-telemetry-provenance.util';
import { HighMobilityTelemetryRoutingService } from './high-mobility-telemetry-routing.service';

describe('HM-P4-A mapping / quality contract', () => {
  const eventTime = new Date('2026-04-17T10:00:00.000Z');
  const ingestionTime = new Date('2026-04-17T10:00:01.000Z');

  it('pins fixture ids in manifest (no drift)', () => {
    const ids = HM_P4A_PINNED_MQTT_FIXTURES.map((f) => f.id);
    expect(ids).toEqual([...HM_P4A_PINNED_FIXTURE_IDS]);
  });

  it('package.json exposes P4-A unit gate script', () => {
    const scripts = packageJson.scripts ?? {};
    expect(scripts[HM_P4A_PINNED_NPM_SCRIPT]).toBeTruthy();
    expect(scripts[HM_P4A_PINNED_NPM_SCRIPT]).toContain('high-mobility-p4a-mapping-contract.unit');
  });

  it.each(HM_P4A_PINNED_MQTT_FIXTURES)('normalizes pinned fixture %s', (fixture) => {
    const buf = Buffer.from(JSON.stringify(fixture.payload), 'utf-8');
    const preview = extractHmMqttJsonPreview(buf);
    expect(preview.parseError).toBeUndefined();
    expect(preview.messageId).toBe((fixture.payload.message_id as string) ?? null);

    const normalized = normalizeHmMqttTelemetryPayload(
      preview.messageId ?? fixture.id,
      (fixture.payload.vin as string) ?? null,
      null,
      'hm/telemetry/v2/WVWZZZ1JZXW000001',
      eventTime,
      fixture.payload,
    );

    expect(normalized.batteryVoltage).toBe(fixture.expect.batteryVoltage);
    expect(normalized.latitude).toBe(fixture.expect.latitude);
    expect(normalized.longitude).toBe(fixture.expect.longitude);
    expect(normalized.speedKmh).toBe(fixture.expect.speedKmh);

    if (fixture.expect.emptyRawData) {
      expect(Object.keys(normalized.rawSignals)).toHaveLength(0);
    }

    const provenance = buildHmTelemetryProvenance({
      schemaVersion: preview.version,
      eventTime,
      ingestionTime,
      appContainerType: 'HM_TELEMETRY_APP',
      authorizedLinkId: 'vls-link-fixture-1',
    });
    expect(provenance.provider).toBe('HIGH_MOBILITY');
    expect(provenance.appContainerType).toBe('HM_TELEMETRY_APP');
    expect(provenance.eventTimeIso).toBe(eventTime.toISOString());
    expect(provenance.ingestionTimeIso).toBe(ingestionTime.toISOString());
    expect(provenance.authorizedLinkId).toBe('vls-link-fixture-1');
  });

  it('NC-06.1 identity scope rejects VIN-only persistence', () => {
    expect(() =>
      assertHmTelemetryPersistenceIdentityScope({
        vin: 'WVWZZZ1JZXW000001',
        authorizedVehicleDataSourceLinkId: null,
        tenantOrganizationId: 'org-1',
      }),
    ).toThrow(/VIN-only persistence denied/);

    expect(() =>
      assertHmTelemetryPersistenceIdentityScope({
        vin: 'WVWZZZ1JZXW000001',
        authorizedVehicleDataSourceLinkId: 'link-1',
        tenantOrganizationId: 'org-1',
      }),
    ).not.toThrow();
  });

  it('routing service remains downstream-stub (NC-06.4)', async () => {
    const routingPath = path.join(__dirname, 'high-mobility-telemetry-routing.service.ts');
    const src = fs.readFileSync(routingPath, 'utf-8');
    expect(src).not.toMatch(/TripFsm|DrivingScore|BatteryService|DimoSegment/);
    expect(src).toMatch(/Does NOT yet activate final business modules/);

    const routing = new HighMobilityTelemetryRoutingService();
    const spy = jest.spyOn(routing['logger'], 'debug').mockImplementation(() => undefined);
    await routing.route({
      messageId: 'r1',
      vin: 'WVWZZZ1JZXW000001',
      hmVehicleId: null,
      topic: 't',
      messageTimestamp: eventTime.toISOString(),
      latitude: 1,
      longitude: 2,
      speedKmh: 3,
      ignitionOn: true,
      odometerId: 1000,
      fuelLevelPercent: 50,
      batteryVoltage: 12,
      engineCoolantTemperatureC: 90,
      rawSignals: { diagnostics: {} },
    });
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});