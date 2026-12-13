import { Injectable } from '@nestjs/common';
import { VehicleRegistryLifecycle } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { loadMasterDashboardFleetTelemetryReadiness } from './master-dashboard-fleet-telemetry.util';
import {
  MASTER_DASHBOARD_FLEET_SECTION_CONTRACT_VERSION,
  type MasterDashboardFleetCountKpiV1,
  type MasterDashboardFleetSectionPayloadV1,
} from './master-dashboard-fleet-section.types';

@Injectable()
export class MasterDashboardFleetSectionReader {
  constructor(private readonly prisma: PrismaService) {}

  async readFleetSection(
    options: { evaluationNow?: Date } = {},
  ): Promise<MasterDashboardFleetSectionPayloadV1> {
    const evaluationNow = options.evaluationNow ?? new Date();
    const [activeFleet, telemetryReadiness] = await Promise.all([
      this.readActiveFleet(),
      loadMasterDashboardFleetTelemetryReadiness(this.prisma, evaluationNow),
    ]);

    return {
      contractVersion: MASTER_DASHBOARD_FLEET_SECTION_CONTRACT_VERSION,
      activeFleet,
      telemetryReadiness,
    };
  }

  private async readCount(query: () => Promise<number>): Promise<MasterDashboardFleetCountKpiV1> {
    try {
      return { value: await query(), unknownCount: false };
    } catch {
      return { value: null, unknownCount: true };
    }
  }

  private async readActiveFleet(): Promise<MasterDashboardFleetSectionPayloadV1['activeFleet']> {
    const [total, active] = await Promise.all([
      this.readCount(() => this.prisma.vehicle.count()),
      this.readCount(() =>
        this.prisma.vehicle.count({
          where: { registryLifecycle: VehicleRegistryLifecycle.ACTIVE },
        }),
      ),
    ]);
    return { total, active };
  }
}