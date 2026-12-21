/**
 * PDI-T-401 — Central PDI read-response serialization (plate default-deny).
 *
 * PDI-TD-IAM-PLATE-001: No proven IAM vehicle plate field gate exists in this repository;
 * all read surfaces omit `licensePlate` until a future paired IAM PR wires `allowLicensePlate`.
 */
import { assertPdiReadJsonOmitsPlateFields } from './pdi-read-projection.omission';
import type { PdiIdentityMonitoringSnapshotDto } from './pdi-identity-monitoring.service';

export type PdiPlateReadSerializationPolicy = {
  allowLicensePlate: boolean;
};

export const PDI_DEFAULT_DENY_PLATE_READ_POLICY: PdiPlateReadSerializationPolicy = {
  allowLicensePlate: false,
};

/** Read JSON surfaces under default-deny plate policy after PDI-T-303 + PDI-T-401 monitoring completion. */
export const PDI_PLATE_OMISSION_AUDITED_READ_SURFACES = [
  'GET admin/physical-device-inventory/devices',
  'GET admin/physical-device-inventory/devices/:deviceId',
  'GET admin/physical-device-inventory/summary',
  'GET admin/physical-device-inventory/identity-monitoring/live-snapshot',
  'GET admin/physical-device-inventory/vehicle-install-search',
] as const;

/**
 * Final gate for identity-monitoring live-snapshot responses (PDI-SEC-GAP-001).
 * Monitoring rows are built without plate fields; this asserts the contract before emit.
 */
export function serializePdiIdentityMonitoringLiveSnapshotForRead(
  snapshot: PdiIdentityMonitoringSnapshotDto,
  policy: PdiPlateReadSerializationPolicy = PDI_DEFAULT_DENY_PLATE_READ_POLICY,
): PdiIdentityMonitoringSnapshotDto {
  if (policy.allowLicensePlate) {
    throw new Error(
      'PDI plate IAM hook is not proven in repository (PDI-TD-IAM-PLATE-001); allowLicensePlate must remain false',
    );
  }
  assertPdiReadJsonOmitsPlateFields(snapshot);
  return snapshot;
}