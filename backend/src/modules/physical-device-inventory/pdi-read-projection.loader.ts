import type { PrismaService } from '@shared/database/prisma.service';
import {
  mapPdiOrganizationDisplayProjection,
  mapPdiVehicleDisplayProjection,
  type PdiOrganizationNameSource,
  type PdiVehicleLabelSource,
} from './pdi-read-projection.mapper';
import type {
  PdiOrganizationDisplayProjectionDto,
  PdiVehicleDisplayProjectionDto,
} from './pdi-read-projection.types';

/** Vehicle fields for display label only — intentionally excludes licensePlate (PDI-T-303). */
const VEHICLE_LABEL_SELECT = {
  id: true,
  vehicleName: true,
  make: true,
  model: true,
  organizationId: true,
} as const;

const ORGANIZATION_NAME_SELECT = {
  id: true,
  companyName: true,
} as const;

export type PdiReadProjectionLookupMaps = {
  vehiclesById: Map<string, PdiVehicleLabelSource & { organizationId: string }>;
  organizationsById: Map<string, PdiOrganizationNameSource>;
  vehicleProjectionById: Map<string, PdiVehicleDisplayProjectionDto>;
  organizationProjectionById: Map<string, PdiOrganizationDisplayProjectionDto>;
};

export async function loadPdiReadProjectionMaps(
  prisma: PrismaService,
  input: { vehicleIds: string[]; organizationIds: string[] },
): Promise<PdiReadProjectionLookupMaps> {
  const vehicleIds = [...new Set(input.vehicleIds.filter(Boolean))];
  const organizationIds = [...new Set(input.organizationIds.filter(Boolean))];

  const [vehicles, organizations] = await Promise.all([
    vehicleIds.length === 0
      ? Promise.resolve([] as Array<PdiVehicleLabelSource & { organizationId: string }>)
      : prisma.vehicle.findMany({
          where: { id: { in: vehicleIds } },
          select: VEHICLE_LABEL_SELECT,
        }),
    organizationIds.length === 0
      ? Promise.resolve([] as PdiOrganizationNameSource[])
      : prisma.organization.findMany({
          where: { id: { in: organizationIds } },
          select: ORGANIZATION_NAME_SELECT,
        }),
  ]);

  const vehiclesById = new Map(vehicles.map((v) => [v.id, v]));
  const organizationsById = new Map(organizations.map((o) => [o.id, o]));

  const vehicleProjectionById = new Map<string, PdiVehicleDisplayProjectionDto>();
  for (const vehicle of vehicles) {
    const projection = mapPdiVehicleDisplayProjection(vehicle);
    if (projection) vehicleProjectionById.set(vehicle.id, projection);
  }

  const organizationProjectionById = new Map<string, PdiOrganizationDisplayProjectionDto>();
  for (const org of organizations) {
    const projection = mapPdiOrganizationDisplayProjection(org);
    if (projection) organizationProjectionById.set(org.id, projection);
  }

  return {
    vehiclesById,
    organizationsById,
    vehicleProjectionById,
    organizationProjectionById,
  };
}