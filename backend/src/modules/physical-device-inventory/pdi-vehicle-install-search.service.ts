import { Injectable } from '@nestjs/common';
import { PhysicalDeviceAssignmentKind } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { VehiclesOperationalService } from '@modules/vehicles/vehicles-operational.service';
import type { VehicleInstallSearchQueryDto } from './dto/vehicle-install-search-query.dto';
import { buildPdiVehicleDisplayLabel } from './pdi-read-projection.mapper';
import { assertPdiReadJsonOmitsPlateFields } from './pdi-read-projection.omission';
import type {
  PdiVehicleInstallSearchResponseDto,
  PdiVehicleInstallSearchRowDto,
} from './pdi-vehicle-install-search.types';

@Injectable()
export class PdiVehicleInstallSearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vehiclesOperational: VehiclesOperationalService,
  ) {}

  /**
   * PDI-T-404 — VO operational search contract with PDI install-eligibility filter
   * (ACTIVE registry, not already holding another open PDI install).
   */
  async searchForInstall(query: VehicleInstallSearchQueryDto): Promise<PdiVehicleInstallSearchResponseDto> {
    const page = query.page ?? 1;
    const limit = Math.min(50, Math.max(1, query.limit ?? 20));

    const voResult = await this.vehiclesOperational.findAllOperational({
      page,
      limit: Math.min(50, limit),
      q: query.q,
      organizationId: query.organizationId,
      registrationState: 'registered',
      registryLifecycle: 'ACTIVE',
      sort: 'vehicle',
    });

    const vehicleIds = voResult.data
      .map((row) => row.vehicleId)
      .filter((id): id is string => id != null);

    const occupiedIds = await this.loadOccupiedVehicleIds(vehicleIds);

    const rows: PdiVehicleInstallSearchRowDto[] = [];
    for (const row of voResult.data) {
      if (!row.vehicleId || occupiedIds.has(row.vehicleId)) {
        continue;
      }
      const mapped: PdiVehicleInstallSearchRowDto = {
        vehicleId: row.vehicleId,
        displayLabel:
          row.displayTitle?.trim() ||
          buildPdiVehicleDisplayLabel({
            id: row.vehicleId,
            vehicleName: null,
            make: row.make,
            model: row.model,
          }),
        organizationId: row.organizationId ?? '',
        organizationName: row.organizationName,
      };
      if (!mapped.organizationId) {
        continue;
      }
      assertPdiReadJsonOmitsPlateFields(mapped);
      rows.push(mapped);
    }

    const response: PdiVehicleInstallSearchResponseDto = {
      data: rows,
      meta: voResult.meta,
    };
    assertPdiReadJsonOmitsPlateFields(response);
    return response;
  }

  private async loadOccupiedVehicleIds(vehicleIds: string[]): Promise<Set<string>> {
    if (vehicleIds.length === 0) {
      return new Set();
    }
    const occupied = await this.prisma.physicalDeviceAssignment.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        assignmentKind: PhysicalDeviceAssignmentKind.INSTALL,
        effectiveTo: null,
      },
      select: { vehicleId: true },
    });
    const set = new Set<string>();
    for (const row of occupied) {
      if (row.vehicleId) {
        set.add(row.vehicleId);
      }
    }
    return set;
  }
}