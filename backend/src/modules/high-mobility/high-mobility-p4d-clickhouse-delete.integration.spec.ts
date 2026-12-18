import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { ClickHouseService } from '@modules/clickhouse/clickhouse.service';
import { ClickHouseSchemaService } from '@modules/clickhouse/clickhouse-schema.service';
import { ClickHouseOrgIdBackfillService } from '@modules/clickhouse/clickhouse-org-id-backfill.service';
import { HighMobilityTelemetryClickhouseHistoryService } from './high-mobility-telemetry-clickhouse-history.service';
import { buildHmTelemetryClickhouseObservationRow } from './high-mobility-telemetry-clickhouse-history.logic';

const runRealEngine =
  process.env.HM_P4D_CLICKHOUSE_DELETE === '1' && Boolean(process.env.CLICKHOUSE_URL);

(runRealEngine ? describe : describe.skip)('HM P4-D ClickHouse tenant delete (real engine)', () => {
  let history: HighMobilityTelemetryClickhouseHistoryService;
  let ch: ClickHouseService;

  const orgA = '00000000-0000-4000-8000-0000000000a1';
  const orgB = '00000000-0000-4000-8000-0000000000b2';
  const linkA = '00000000-0000-4000-8000-0000000000l1';
  const linkB = '00000000-0000-4000-8000-0000000000l2';

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      providers: [
        ClickHouseService,
        ClickHouseSchemaService,
        {
          provide: ClickHouseOrgIdBackfillService,
          useValue: { runAfterMigration007: async () => undefined },
        },
        HighMobilityTelemetryClickhouseHistoryService,
      ],
    }).compile();
    ch = module.get(ClickHouseService);
    await module.init();
    history = module.get(HighMobilityTelemetryClickhouseHistoryService);
    if (!ch.isAvailable) {
      throw new Error('CLICKHOUSE_URL configured but unavailable');
    }
  }, 120_000);

  async function insert(orgId: string, linkId: string, messageId: string) {
    const row = buildHmTelemetryClickhouseObservationRow({
      organizationId: orgId,
      vehicleId: randomVehicleId(orgId),
      vehicleDataSourceLinkId: linkId,
      hmVehicleId: `hm-${messageId}`,
      vin: 'WVWZZZ1JZXW000088',
      messageId,
      eventAt: new Date(),
      capabilityGroups: ['location'],
    });
    await ch.getClient().insert({ table: 'hm_telemetry_observations', values: [row], format: 'JSONEachRow' });
  }

  function randomVehicleId(orgId: string) {
    return `${orgId.slice(0, 8)}-0000-4000-8000-0000000000v1`;
  }

  it('P4D-CH-01 deleteObservationsForTenantLink removes only matching org+link', async () => {
    const msgA = `p4d-del-a-${Date.now()}`;
    const msgB = `p4d-del-b-${Date.now()}`;
    await insert(orgA, linkA, msgA);
    await insert(orgB, linkB, msgB);

    await history.deleteObservationsForTenantLink(orgA, linkA);

    const countFor = async (orgId: string, linkId: string, messageId: string) => {
      const result = await ch.getClient().query({
        query: `
          SELECT count() AS c FROM hm_telemetry_observations
          WHERE org_id = {orgId:String} AND vehicle_data_source_link_id = {linkId:String} AND message_id = {messageId:String}
        `,
        query_params: { orgId, linkId, messageId },
        format: 'JSONEachRow',
      });
      const rows = await result.json<{ c: string }>();
      return Number(rows[0]?.c ?? 0);
    };

    expect(await countFor(orgA, linkA, msgA)).toBe(0);
    expect(await countFor(orgB, linkB, msgB)).toBeGreaterThanOrEqual(1);
  }, 90_000);
});