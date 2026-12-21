import {
  PDI_DEFAULT_DENY_PLATE_READ_POLICY,
  PDI_PLATE_OMISSION_AUDITED_READ_SURFACES,
  serializePdiIdentityMonitoringLiveSnapshotForRead,
} from './pdi-read-response.serializer';
import type { PdiIdentityMonitoringSnapshotDto } from './pdi-identity-monitoring.service';
import { assertPdiReadJsonOmitsPlateFields } from './pdi-read-projection.omission';

const BASE_SNAPSHOT: PdiIdentityMonitoringSnapshotDto = {
  evaluatedAt: '2026-10-22T12:00:00.000Z',
  evaluationScope: 'RUPTELA_R1_ACTIVE_INSTALL',
  lastSuccessfulDimoVehicleSyncAt: null,
  inventoryRegisteredCount: 1,
  inventoryInstalledCount: 1,
  summary: { matchCount: 1, driftCount: 0, unconfirmedCount: 0 },
  devices: [
    {
      physicalDeviceId: '11111111-1111-4111-8111-111111111111',
      vehicleId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      vehicleLabel: 'VW Tiguan',
      dimoTokenId: 1,
      expectedSerialMasked: 'R1-***',
      observedSerialMasked: 'R1-***',
      mirrorSyncedAt: '2026-10-22T11:00:00.000Z',
      identityStatus: 'MATCH',
      confidence: 'HIGH',
      detailCodes: ['SERIAL_ALIGNED'],
      evidenceStale: false,
    },
  ],
  note: 'test',
};

describe('pdi-read-response.serializer (PDI-T-401)', () => {
  it('audits identity-monitoring live-snapshot under default-deny plate policy', () => {
    const out = serializePdiIdentityMonitoringLiveSnapshotForRead(BASE_SNAPSHOT);
    expect(out).toEqual(BASE_SNAPSHOT);
    assertPdiReadJsonOmitsPlateFields(out);
  });

  it('rejects allowLicensePlate until IAM plate hook is proven', () => {
    expect(() =>
      serializePdiIdentityMonitoringLiveSnapshotForRead(BASE_SNAPSHOT, {
        allowLicensePlate: true,
      }),
    ).toThrow(/PDI-TD-IAM-PLATE-001/);
  });

  it('throws when snapshot contains forbidden plate keys (leakage guard)', () => {
    const leaky = {
      ...BASE_SNAPSHOT,
      devices: [
        {
          ...BASE_SNAPSHOT.devices[0],
          licensePlate: 'B-LEAK 1',
        },
      ],
    } as unknown as PdiIdentityMonitoringSnapshotDto;

    expect(() => serializePdiIdentityMonitoringLiveSnapshotForRead(leaky)).toThrow(
      /PDI-T-303/,
    );
  });

  it('documents audited read surfaces including monitoring', () => {
    expect(PDI_PLATE_OMISSION_AUDITED_READ_SURFACES).toContain(
      'GET admin/physical-device-inventory/identity-monitoring/live-snapshot',
    );
    expect(PDI_DEFAULT_DENY_PLATE_READ_POLICY.allowLicensePlate).toBe(false);
  });
});