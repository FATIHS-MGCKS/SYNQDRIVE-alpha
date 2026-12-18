import type { PrismaClient } from '@prisma/client';
import type { HmConnectivityContext } from './hm-connectivity-context.types';

export async function loadHmConnectivityContextByVehicleId(
  prisma: Pick<PrismaClient, 'highMobilityVehicle' | 'hmLatestTelemetryState'>,
  vehicleIds: string[],
): Promise<Map<string, HmConnectivityContext>> {
  const result = new Map<string, HmConnectivityContext>();
  if (vehicleIds.length === 0) return result;

  const hmRows = await prisma.highMobilityVehicle.findMany({
    where: {
      synqdriveVehicleId: { in: vehicleIds },
      isActive: true,
    },
    select: {
      id: true,
      synqdriveVehicleId: true,
      vin: true,
      clearanceStatus: true,
      eligibilityStatus: true,
      registrationState: true,
    },
  });

  if (hmRows.length === 0) return result;

  const vins = [...new Set(hmRows.map((row) => row.vin))];
  const latestRows = await prisma.hmLatestTelemetryState.findMany({
    where: {
      vin: { in: vins },
      appContainerType: 'HM_TELEMETRY_APP',
    },
    select: {
      vin: true,
      lastEventAt: true,
      lastReceivedAt: true,
      latitude: true,
      longitude: true,
      speedKmh: true,
      odometerKm: true,
      fuelLevelPercent: true,
    },
  });
  const latestByVin = new Map(latestRows.map((row) => [row.vin, row]));

  for (const hm of hmRows) {
    if (!hm.synqdriveVehicleId) continue;
    const latest = latestByVin.get(hm.vin);
    result.set(hm.synqdriveVehicleId, {
      hmVehicleId: hm.id,
      clearanceStatus: hm.clearanceStatus,
      eligibilityStatus: hm.eligibilityStatus,
      registrationState: hm.registrationState,
      lastEventAt: latest?.lastEventAt ?? null,
      lastReceivedAt: latest?.lastReceivedAt ?? null,
      latitude: latest?.latitude ?? null,
      longitude: latest?.longitude ?? null,
      speedKmh: latest?.speedKmh ?? null,
      odometerKm: latest?.odometerKm ?? null,
      fuelLevelPercent: latest?.fuelLevelPercent ?? null,
    });
  }

  return result;
}