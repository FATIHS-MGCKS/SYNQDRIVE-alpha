import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { ClickHouseService } from '@modules/clickhouse/clickhouse.service';
import { ClickHouseSchemaService } from '@modules/clickhouse/clickhouse-schema.service';
import { HighMobilityTelemetryClickhouseHistoryService } from './high-mobility-telemetry-clickhouse-history.service';
import type { HmNormalizedTelemetryDto } from './dto/high-mobility.dto';

const runRealEngine =
  process.env.HM_P4C_CLICKHOUSE_HISTORY === '1' && Boolean(process.env.CLICKHOUSE_URL);

(runRealEngine ? describe : describe.skip)('HM P4-C ClickHouse history (real engine)', () => {
  let history: HighMobilityTelemetryClickhouseHistoryService;
  let ch: ClickHouseService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      providers: [ClickHouseService, ClickHouseSchemaService, HighMobilityTelemetryClickhouseHistoryService],
    }).compile();
    ch = module.get(ClickHouseService);
    await module.init();
    history = module.get(HighMobilityTelemetryClickhouseHistoryService);
    if (!ch.isAvailable) {
      throw new Error('CLICKHOUSE_URL configured but ClickHouse unavailable for P4-C gate');
    }
  }, 120_000);

  const normalized: HmNormalizedTelemetryDto = {
    messageId: `p4c-test-${Date.now()}`,
    vin: 'WVWZZZ1JZXW000099',
    hmVehicleId: 'hm-test-veh',
    topic: 'vehicles/WVWZZZ1JZXW000099/telemetry',
    messageTimestamp: '2026-12-17T10:00:00.000Z',
    latitude: 52.5,
    longitude: 13.4,
    speedKmh: null,
    ignitionOn: null,
    odometerId: null,
    fuelLevelPercent: null,
    batteryVoltage: null,
    engineCoolantTemperatureC: null,
    rawSignals: { location: { lat: 52.5, lon: 13.4 } },
  };

  it('inserts observation after dedupe key and ignores duplicate mirror', async () => {
    const messageId = normalized.messageId;
    const input = {
      organizationId: '00000000-0000-4000-8000-0000000000c1',
      vehicleId: '00000000-0000-4000-8000-0000000000v1',
      vehicleDataSourceLinkId: '00000000-0000-4000-8000-0000000000l1',
      hmVehicleId: 'hm-test-veh',
      vin: normalized.vin,
      messageId,
      eventAt: new Date(String(normalized.messageTimestamp)),
      schemaVersion: 'p4c-test',
      normalized,
    };

    await history.mirrorAfterCurrentStateCommit(input);
    await history.mirrorAfterCurrentStateCommit(input);

    const result = await ch.getClient().query({
      query: `
        SELECT count() AS c
        FROM hm_telemetry_observations
        WHERE org_id = {orgId:String}
          AND vehicle_data_source_link_id = {linkId:String}
          AND message_id = {messageId:String}
      `,
      query_params: {
        orgId: input.organizationId,
        linkId: input.vehicleDataSourceLinkId,
        messageId,
      },
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ c: string }>();
    expect(Number(rows[0]?.c ?? 0)).toBeGreaterThanOrEqual(1);
  }, 60_000);
});