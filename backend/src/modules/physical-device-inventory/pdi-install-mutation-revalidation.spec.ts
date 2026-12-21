import {
  PhysicalDeviceIdentityStatus,
  PhysicalDeviceInventoryStatus,
  VehicleRegistryLifecycle,
} from '@prisma/client';
import type { HttpException } from '@nestjs/common';
import { revalidateInstallMutationEligibility } from './pdi-install-mutation-revalidation';
import {
  PHYSICAL_DEVICE_ALREADY_INSTALLED,
  PHYSICAL_DEVICE_NOT_INSTALL_ELIGIBLE,
  PHYSICAL_DEVICE_VEHICLE_NOT_ELIGIBLE,
  PHYSICAL_DEVICE_VEHICLE_ORG_MISMATCH,
} from './physical-device-inventory.errors';

function expectHttpError(
  fn: () => void,
  expected: { code: string; reasonCode?: string },
): void {
  try {
    fn();
    throw new Error('expected HttpException');
  } catch (error) {
    const ex = error as HttpException;
    expect(typeof ex.getResponse).toBe('function');
    expect(ex.getResponse()).toMatchObject(expected);
  }
}

describe('pdi-install-mutation-revalidation (PDI-T-403)', () => {
  const baseDevice = {
    id: 'device-1',
    identityStatus: PhysicalDeviceIdentityStatus.VERIFIED,
    status: PhysicalDeviceInventoryStatus.AVAILABLE,
    ownerOrganizationId: 'org-a',
    hasActiveVehicleAssignment: false,
  };
  const baseVehicle = {
    id: 'vehicle-1',
    organizationId: 'org-a',
    registryLifecycle: VehicleRegistryLifecycle.ACTIVE,
  };

  it('passes when device and vehicle are eligible and vehicle is not occupied', () => {
    expect(() =>
      revalidateInstallMutationEligibility({
        device: baseDevice,
        vehicle: baseVehicle,
        vehicleOccupiedByOtherDevice: false,
      }),
    ).not.toThrow();
  });

  it('rejects unverified identity', () => {
    expectHttpError(
      () =>
        revalidateInstallMutationEligibility({
          device: {
            ...baseDevice,
            identityStatus: PhysicalDeviceIdentityStatus.NEEDS_CLARIFICATION,
          },
          vehicle: baseVehicle,
          vehicleOccupiedByOtherDevice: false,
        }),
      { code: PHYSICAL_DEVICE_NOT_INSTALL_ELIGIBLE, reasonCode: 'IDENTITY_NOT_VERIFIED' },
    );
  });

  it('rejects device with active install', () => {
    expectHttpError(
      () =>
        revalidateInstallMutationEligibility({
          device: { ...baseDevice, hasActiveVehicleAssignment: true },
          vehicle: baseVehicle,
          vehicleOccupiedByOtherDevice: false,
        }),
      { code: PHYSICAL_DEVICE_ALREADY_INSTALLED },
    );
  });

  it('rejects offboarded vehicle registry', () => {
    expectHttpError(
      () =>
        revalidateInstallMutationEligibility({
          device: baseDevice,
          vehicle: {
            ...baseVehicle,
            registryLifecycle: VehicleRegistryLifecycle.OFFBOARDED,
          },
          vehicleOccupiedByOtherDevice: false,
        }),
      {
        code: PHYSICAL_DEVICE_VEHICLE_NOT_ELIGIBLE,
        reasonCode: `REGISTRY_${VehicleRegistryLifecycle.OFFBOARDED}`,
      },
    );
  });

  it('rejects org mismatch', () => {
    expectHttpError(
      () =>
        revalidateInstallMutationEligibility({
          device: baseDevice,
          vehicle: { ...baseVehicle, organizationId: 'org-b' },
          vehicleOccupiedByOtherDevice: false,
        }),
      { code: PHYSICAL_DEVICE_VEHICLE_ORG_MISMATCH },
    );
  });

  it('rejects vehicle already occupied by another device (independent of search UI)', () => {
    expectHttpError(
      () =>
        revalidateInstallMutationEligibility({
          device: baseDevice,
          vehicle: baseVehicle,
          vehicleOccupiedByOtherDevice: true,
        }),
      {
        code: PHYSICAL_DEVICE_VEHICLE_NOT_ELIGIBLE,
        reasonCode: 'VEHICLE_PDI_INSTALL_OCCUPIED',
      },
    );
  });
});