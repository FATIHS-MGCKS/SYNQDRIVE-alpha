import { Injectable } from '@nestjs/common';
import { PhysicalDeviceAssignmentKind } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  buildPaginatedResult,
  parsePagination,
} from '@shared/utils/pagination';
import { buildRegisteredOperationalWherePdiInstallPicker } from '@modules/vehicles/vehicles-operational-query.util';
import type { VehicleInstallSearchQueryDto } from './dto/vehicle-install-search-query.dto';
import { buildPdiVehicleDisplayLabel } from './pdi-read-projection.mapper';
import { assertPdiReadJsonOmitsPlateFields } from './pdi-read-projection.omission';
import type {
  PdiVehicleInstallSearchResponseDto,
  PdiVehicleInstallSearchRowDto,
} from './pdi-vehicle-install-search.types';

@Injectable()
export class PdiVehicleInstallSearchService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * PDI-T-404 — VO-aligned operational scope (ACTIVE registered) via shared query util;
   * plate-free `q` and `displayLabel`; excludes vehicles with open PDI INSTALL assignments.
   *
   * Pagination meta reflects VO-style totals on the **pre-occupancy** registered set; `data`
   * may be shorter than `limit` when occupied vehicles appear on the page (F-06 residual).
   */
  async searchForInstall(query: VehicleInstallSearchQueryDto): Promise<PdiVehicleInstallSearchResponseDto> {
    const page = query.page ?? 1;
    const limit = Math.min(50, Math.max(1, query.limit ?? 20));
    const { skip, take } = parsePagination({ page, limit });

    const where = buildRegisteredOperationalWherePdiInstallPicker({
      page,
      limit,
      q: query.q,
      organizationId: query.organizationId,
      registrationState: 'registered',
      registryLifecycle: 'ACTIVE',
    });

    const [vehicles, total] = await Promise.all([
      this.prisma.vehicle.findMany({
        where,
        skip,
        take,
        orderBy: [{ make: 'asc' }, { model: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          vehicleName: true,
          make: true,
          model: true,
          licensePlate: true,
          organizationId: true,
          organization: { select: { companyName: true } },
        },
      }),
      this.prisma.vehicle.count({ where }),
    ]);

    const vehicleIds = vehicles.map((v) => v.id);
    const occupiedIds = await this.loadOccupiedVehicleIds(vehicleIds);

    const rows: PdiVehicleInstallSearchRowDto[] = [];
    for (const vehicle of vehicles) {
      if (occupiedIds.has(vehicle.id) || !vehicle.organizationId) {
        continue;
      }
      const mapped: PdiVehicleInstallSearchRowDto = {
        vehicleId: vehicle.id,
        displayLabel: buildPdiVehicleDisplayLabel({
          id: vehicle.id,
          vehicleName: vehicle.vehicleName,
          make: vehicle.make,
          model: vehicle.model,
        }),
        organizationId: vehicle.organizationId,
        organizationName: vehicle.organization?.companyName ?? null,
      };
      assertPdiReadJsonOmitsPlateFields(mapped);
      const serialized = JSON.stringify(mapped);
      if (vehicle.licensePlate?.trim() && serialized.includes(vehicle.licensePlate.trim())) {
        throw new Error('PDI install search displayLabel must not embed license plate');
      }
      rows.push(mapped);
    }

    const paginated = buildPaginatedResult(rows, total, { page, limit });
    const response: PdiVehicleInstallSearchResponseDto = {
      data: paginated.data,
      meta: paginated.meta,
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