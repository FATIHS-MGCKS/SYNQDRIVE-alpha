/**
 * HM-P5 — downstream negative boundary (static + routing stub contract).
 */
import * as fs from 'fs';
import * as path from 'path';
import { HighMobilityTelemetryRoutingService } from './high-mobility-telemetry-routing.service';

const hmRoot = path.resolve(__dirname);

const FORBIDDEN_DOWNSTREAM_IMPORT_PATTERNS = [
  /from ['"]@modules\/trips\//,
  /from ['"].*trip-fsm/,
  /from ['"].*driving-score/,
  /from ['"].*battery-intelligence/,
  /from ['"]@modules\/health/,
  /from ['"]@modules\/rental\//,
  /TripFsmService/,
  /AbuseDetection/,
];

function readHmTsSources(): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) {
        files.push(full);
      }
    }
  };
  walk(hmRoot);
  return files.map((file) => fs.readFileSync(file, 'utf8'));
}

describe('HM-P5 downstream negative boundary (unit)', () => {
  it('P5-NEG-01 routing + MQTT consumers do not import trip/health/battery/rental pipelines', () => {
    const targets = [
      'high-mobility-telemetry-routing.service.ts',
      'high-mobility-telemetry-app-mqtt-consumer.service.ts',
      'high-mobility-health-app-mqtt-consumer.service.ts',
    ];
    for (const rel of targets) {
      const src = fs.readFileSync(path.join(hmRoot, rel), 'utf8');
      for (const pattern of FORBIDDEN_DOWNSTREAM_IMPORT_PATTERNS) {
        expect(src).not.toMatch(pattern);
      }
    }
  });

  it('P5-NEG-02 routing service remains log-only stub (NC-06.4 continuity)', async () => {
    const routing = new HighMobilityTelemetryRoutingService();
    const debug = jest.spyOn(routing['logger'], 'debug').mockImplementation(() => undefined);
    await routing.route({
      messageId: 'msg-1',
      vin: 'VINNEG',
      hmVehicleId: null,
      topic: 'live/data',
      messageTimestamp: new Date().toISOString(),
      latitude: 1,
      longitude: 2,
      speedKmh: 3,
      ignitionOn: true,
      odometerId: 1000,
      fuelLevelPercent: 40,
      batteryVoltage: 12.4,
      engineCoolantTemperatureC: 90,
      rawSignals: { dtc: [] },
    });
    expect(debug).toHaveBeenCalled();
    const sources = readHmTsSources();
    for (const src of sources) {
      if (!src.includes('high-mobility-telemetry-routing.service')) continue;
      expect(src).not.toMatch(/vehicleSnapshotService|hmTripBoundaryService|TripFsm/);
    }
  });
});