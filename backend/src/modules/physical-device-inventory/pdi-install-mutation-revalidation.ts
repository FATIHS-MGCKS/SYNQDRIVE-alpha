import {
  PhysicalDeviceAssignmentKind,
  PhysicalDeviceIdentityStatus,
  PhysicalDeviceInventoryStatus,
  VehicleRegistryLifecycle,
} from '@prisma/client';
import type { Prisma } from '@prisma/client';
import {
  physicalDeviceAlreadyInstalled,
  physicalDeviceNotFound,
  physicalDeviceNotInstallEligible,
  physicalDeviceVehicleNotEligible,
  physicalDeviceVehicleOrgMismatch,
} from './physical-device-inventory.errors';

export type PdiInstallMutationDeviceSnapshot = {
  id: string;
  identityStatus: PhysicalDeviceIdentityStatus;
  status: PhysicalDeviceInventoryStatus;
  ownerOrganizationId: string | null;
  hasActiveVehicleAssignment: boolean;
};

export type PdiInstallMutationVehicleSnapshot = {
  id: string;
  organizationId: string;
  registryLifecycle: VehicleRegistryLifecycle;
};

type Tx = Prisma.TransactionClient;

/**
 * PDI-T-403 / PDI-SEC-GAP-003 — server-side install eligibility independent of search UI.
 * Callers must resolve device and vehicle by authoritative ids (never trust client labels).
 */
export function revalidateInstallMutationEligibility(input: {
  device: PdiInstallMutationDeviceSnapshot;
  vehicle: PdiInstallMutationVehicleSnapshot;
  vehicleOccupiedByOtherDevice: boolean;
}): void {
  const { device, vehicle, vehicleOccupiedByOtherDevice } = input;

  if (device.identityStatus !== PhysicalDeviceIdentityStatus.VERIFIED) {
    throw physicalDeviceNotInstallEligible('IDENTITY_NOT_VERIFIED');
  }
  if (device.hasActiveVehicleAssignment) {
    throw physicalDeviceAlreadyInstalled();
  }
  if (device.status !== PhysicalDeviceInventoryStatus.AVAILABLE) {
    throw physicalDeviceNotInstallEligible(`STATUS_${device.status}`);
  }

  if (vehicle.registryLifecycle !== VehicleRegistryLifecycle.ACTIVE) {
    throw physicalDeviceVehicleNotEligible(`REGISTRY_${vehicle.registryLifecycle}`);
  }
  if (device.ownerOrganizationId && device.ownerOrganizationId !== vehicle.organizationId) {
    throw physicalDeviceVehicleOrgMismatch();
  }
  if (vehicleOccupiedByOtherDevice) {
    throw physicalDeviceVehicleNotEligible('VEHICLE_PDI_INSTALL_OCCUPIED');
  }
}

export function toInstallMutationDeviceSnapshot(
  device: {
    id: string;
    identityStatus: PhysicalDeviceIdentityStatus;
    status: PhysicalDeviceInventoryStatus;
    ownerOrganizationId: string | null;
    assignments: Array<{ vehicleId: string | null }>;
  },
): PdiInstallMutationDeviceSnapshot {
  return {
    id: device.id,
    identityStatus: device.identityStatus,
    status: device.status,
    ownerOrganizationId: device.ownerOrganizationId,
    hasActiveVehicleAssignment: device.assignments.some((a) => a.vehicleId != null),
  };
}

/** Serialize concurrent installs targeting the same vehicle (PDI-T-403 / cert race invariant). */
export async function lockVehicleRowForInstallMutation(tx: Tx, vehicleId: string): Promise<void> {
  await tx.$executeRaw`SELECT id FROM vehicles WHERE id = ${vehicleId} FOR UPDATE`;
}

export async function loadInstallMutationVehicleSnapshot(
  tx: Tx,
  vehicleId: string,
): Promise<PdiInstallMutationVehicleSnapshot> {
  const vehicle = await tx.vehicle.findUnique({
    where: { id: vehicleId },
    select: { id: true, organizationId: true, registryLifecycle: true },
  });
  if (!vehicle) {
    throw physicalDeviceVehicleNotEligible('VEHICLE_NOT_FOUND');
  }
  return vehicle;
}

/** True when another physical device holds an open INSTALL assignment on this vehicle. */
export async function isVehicleOccupiedByOtherActiveInstall(
  tx: Tx,
  vehicleId: string,
  physicalDeviceId: string,
): Promise<boolean> {
  const existing = await tx.physicalDeviceAssignment.findFirst({
    where: {
      vehicleId,
      assignmentKind: PhysicalDeviceAssignmentKind.INSTALL,
      effectiveTo: null,
      physicalDeviceId: { not: physicalDeviceId },
    },
    select: { id: true },
  });
  return existing != null;
}

export function assertInstallMutationDeviceExists<T extends { id: string } | null>(
  device: T,
): asserts device is NonNullable<T> {
  if (!device) {
    throw physicalDeviceNotFound();
  }
}