import type {
  PdiOrganizationDisplayProjectionDto,
  PdiVehicleDisplayProjectionDto,
} from './pdi-read-projection.types';

export type PdiVehicleLabelSource = {
  id: string;
  vehicleName: string | null;
  make: string;
  model: string;
};

export type PdiOrganizationNameSource = {
  id: string;
  companyName: string;
};

export function buildPdiVehicleDisplayLabel(vehicle: PdiVehicleLabelSource): string {
  const named = vehicle.vehicleName?.trim();
  if (named) return named;
  const base = [vehicle.make, vehicle.model].filter(Boolean).join(' ').trim();
  return base || vehicle.id;
}

export function mapPdiVehicleDisplayProjection(
  vehicle: PdiVehicleLabelSource | null | undefined,
): PdiVehicleDisplayProjectionDto | null {
  if (!vehicle) return null;
  return {
    vehicleId: vehicle.id,
    displayLabel: buildPdiVehicleDisplayLabel(vehicle),
  };
}

export function mapPdiOrganizationDisplayProjection(
  organization: PdiOrganizationNameSource | null | undefined,
): PdiOrganizationDisplayProjectionDto | null {
  if (!organization) return null;
  const displayName = organization.companyName?.trim() || organization.id;
  return {
    organizationId: organization.id,
    displayName,
  };
}