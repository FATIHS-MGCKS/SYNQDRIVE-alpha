import type { PrismaClient } from '@prisma/client';
import { resolveTelemetryFreshness } from '../../../vehicles/telemetry-freshness.resolver';
import type { MasterDashboardFleetSectionPayloadV1 } from './master-dashboard-fleet-section.types';

function isTelemetryReadyFreshness(freshness: string): boolean {
  return freshness === 'live' || freshness === 'standby';
}

/** P4-CON-01 — platform-wide DIMO-linked telemetry readiness (Master Admin scope). */
export async function loadMasterDashboardFleetTelemetryReadiness(
  prisma: Pick<PrismaClient, 'vehicle'>,
  evaluationNow: Date = new Date(),
): Promise<MasterDashboardFleetSectionPayloadV1['telemetryReadiness']> {
  try {
    const nowMs = evaluationNow.getTime();
    const vehicles = await prisma.vehicle.findMany({
      where: { dimoVehicle: { isNot: null } },
      select: {
        latestState: { select: { lastSeenAt: true, updatedAt: true } },
        dimoVehicle: { select: { lastSignal: true } },
      },
    });

    let readyCount = 0;
    for (const row of vehicles) {
      const resolved = resolveTelemetryFreshness(
        {
          lastSignal: row.dimoVehicle?.lastSignal ?? null,
          latestStateUpdatedAt: row.latestState?.lastSeenAt ?? row.latestState?.updatedAt ?? null,
        },
        nowMs,
      );
      if (isTelemetryReadyFreshness(resolved.freshness)) {
        readyCount += 1;
      }
    }

    return {
      readyCount,
      expectedTotal: vehicles.length,
      unknownDenominator: 'KNOWN',
      queryFailed: false,
    };
  } catch {
    return {
      readyCount: 0,
      expectedTotal: null,
      unknownDenominator: 'UNKNOWN',
      queryFailed: true,
    };
  }
}