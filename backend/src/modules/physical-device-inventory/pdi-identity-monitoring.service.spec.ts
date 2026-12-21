import { DimoPollJobType, DimoPollStatus } from '@prisma/client';
import { PDI_IDENTITY_DRIFT_MIRROR_MAX_AGE_MS } from './pdi-identity-drift-shadow.config';
import { PdiIdentityDriftReasonCode } from './pdi-identity-drift-shadow.types';
import { PdiIdentityMonitoringService } from './pdi-identity-monitoring.service';
import { assertPdiReadJsonOmitsPlateFields } from './pdi-read-projection.omission';

const FROZEN_NOW = new Date('2026-10-22T12:00:00.000Z');
const VEHICLE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const DEVICE_ID = '11111111-1111-4111-8111-111111111111';
const SERIAL = 'R1-865918076209847';

describe('PdiIdentityMonitoringService', () => {
  const prisma = {
    physicalDevice: {
      count: jest.fn(),
    },
    dimoPollLog: {
      findFirst: jest.fn(),
    },
    vehicle: {
      findMany: jest.fn(),
    },
    $queryRaw: jest.fn(),
  };

  function mockInventoryRow(mirrorSyncedAt: Date | null) {
    prisma.$queryRaw
      .mockResolvedValueOnce([
        {
          physical_device_id: DEVICE_ID,
          vehicle_id: VEHICLE_ID,
          token_id: 192922,
          expected_serial: SERIAL,
          identity_status: 'VERIFIED',
          inventory_status: 'INSTALLED',
          active_install_count: 1,
          observed_serial: SERIAL,
          mirror_synced_at: mirrorSyncedAt,
          raw_json: { aftermarketDevice: { serial: SERIAL } },
        },
      ])
      .mockResolvedValueOnce([{ serial_number: SERIAL }]);
  }

  function createService() {
    return new PdiIdentityMonitoringService(prisma as any, () => new Date(FROZEN_NOW));
  }

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.physicalDevice.count.mockResolvedValueOnce(3).mockResolvedValueOnce(3);
    prisma.dimoPollLog.findFirst.mockResolvedValue({
      finishedAt: new Date('2026-10-22T09:46:12.000Z'),
    });
    prisma.vehicle.findMany.mockResolvedValue([
      {
        id: VEHICLE_ID,
        make: 'VW',
        model: 'Tiguan',
        vehicleName: 'Tiguan',
      },
    ]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns live snapshot with MATCH row and sync timestamp when mirror is fresh', async () => {
    const mirrorFresh = new Date(FROZEN_NOW.getTime() - 60 * 60 * 1000);
    mockInventoryRow(mirrorFresh);
    const service = createService();

    const snapshot = await service.getLiveSnapshot();

    expect(snapshot.evaluationScope).toBe('RUPTELA_R1_ACTIVE_INSTALL');
    expect(snapshot.lastSuccessfulDimoVehicleSyncAt).toBe('2026-10-22T09:46:12.000Z');
    expect(snapshot.evaluatedAt).toBe(FROZEN_NOW.toISOString());
    expect(snapshot.summary.matchCount).toBe(1);
    expect(snapshot.devices[0].identityStatus).toBe(PdiIdentityDriftReasonCode.MATCH);
    expect(snapshot.devices[0].evidenceStale).toBe(false);
    expect(snapshot.devices[0].vehicleLabel).toBe('Tiguan');
    expect(snapshot.devices[0]).not.toHaveProperty('licensePlate');
    assertPdiReadJsonOmitsPlateFields(snapshot);
    expect(prisma.dimoPollLog.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          jobType: DimoPollJobType.VEHICLE_SYNC,
          status: DimoPollStatus.SUCCESS,
        }),
      }),
    );
  });

  it('classifies MATCH at the inclusive 25h mirror freshness boundary', async () => {
    const mirrorAtBoundary = new Date(FROZEN_NOW.getTime() - PDI_IDENTITY_DRIFT_MIRROR_MAX_AGE_MS);
    mockInventoryRow(mirrorAtBoundary);
    const service = createService();

    const snapshot = await service.getLiveSnapshot();

    expect(snapshot.summary.matchCount).toBe(1);
    expect(snapshot.devices[0].identityStatus).toBe(PdiIdentityDriftReasonCode.MATCH);
    expect(snapshot.devices[0].detailCodes).toContain('SERIAL_ALIGNED');
  });

  it('classifies IDENTITY_UNCONFIRMED when mirror is older than 25h', async () => {
    const mirrorStale = new Date(
      FROZEN_NOW.getTime() - PDI_IDENTITY_DRIFT_MIRROR_MAX_AGE_MS - 1,
    );
    mockInventoryRow(mirrorStale);
    const service = createService();

    const snapshot = await service.getLiveSnapshot();

    expect(snapshot.summary.matchCount).toBe(0);
    expect(snapshot.summary.unconfirmedCount).toBe(1);
    expect(snapshot.devices[0].identityStatus).toBe(
      PdiIdentityDriftReasonCode.IDENTITY_UNCONFIRMED,
    );
    expect(snapshot.devices[0].detailCodes).toContain('PROVIDER_MIRROR_STALE_OR_MISSING');
    expect(snapshot.devices[0].evidenceStale).toBe(true);
  });

  it('classifies IDENTITY_UNCONFIRMED when mirror timestamp is missing', async () => {
    mockInventoryRow(null);
    const service = createService();

    const snapshot = await service.getLiveSnapshot();

    expect(snapshot.summary.unconfirmedCount).toBe(1);
    expect(snapshot.devices[0].identityStatus).toBe(
      PdiIdentityDriftReasonCode.IDENTITY_UNCONFIRMED,
    );
    expect(snapshot.devices[0].detailCodes).toContain('PROVIDER_MIRROR_STALE_OR_MISSING');
  });

  it('uses injectable clock without relying on wall clock (Jest fake timers defense)', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));

    const mirrorFresh = new Date(FROZEN_NOW.getTime() - 60 * 60 * 1000);
    mockInventoryRow(mirrorFresh);
    const service = createService();

    const snapshot = await service.getLiveSnapshot();

    expect(snapshot.summary.matchCount).toBe(1);
    expect(snapshot.devices[0].identityStatus).toBe(PdiIdentityDriftReasonCode.MATCH);
  });
});