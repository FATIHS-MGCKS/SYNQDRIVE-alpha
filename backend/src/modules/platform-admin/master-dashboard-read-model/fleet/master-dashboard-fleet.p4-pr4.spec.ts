import { VehicleRegistryLifecycle } from '@prisma/client';
import { MasterDashboardFleetSectionReader } from './master-dashboard-fleet-section.reader';

describe('master-dashboard-fleet (P4-FLT-01 / P4-CON-01 / P4-KPI-05 / P4-KPI-06)', () => {
  function readerWithPrisma(prisma: Record<string, unknown>) {
    return new MasterDashboardFleetSectionReader(prisma as any);
  }

  it('P4-FLT-01 / P4-KPI-05: active registry lifecycle vs total fleet', async () => {
    const vehicle = { count: jest.fn() };
    vehicle.count.mockResolvedValueOnce(100).mockResolvedValueOnce(72);
    const prisma = {
      vehicle: {
        ...vehicle,
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const section = await readerWithPrisma(prisma).readFleetSection();
    expect(vehicle.count).toHaveBeenCalledWith({
      where: { registryLifecycle: VehicleRegistryLifecycle.ACTIVE },
    });
    expect(section.activeFleet.total.value).toBe(100);
    expect(section.activeFleet.active.value).toBe(72);
  });

  it('P4-CON-01 / P4-KPI-06: telemetry-ready DIMO-linked vehicles', async () => {
    const recent = new Date('2026-12-12T12:00:00.000Z');
    const prisma = {
      vehicle: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([
          {
            latestState: { lastSeenAt: recent, updatedAt: recent },
            dimoVehicle: { lastSignal: recent },
          },
          {
            latestState: null,
            dimoVehicle: { lastSignal: null },
          },
        ]),
      },
    };
    const section = await readerWithPrisma(prisma).readFleetSection({
      evaluationNow: new Date('2026-12-12T12:05:00.000Z'),
    });
    expect(section.telemetryReadiness.expectedTotal).toBe(2);
    expect(section.telemetryReadiness.readyCount).toBe(1);
    expect(section.telemetryReadiness.unknownDenominator).toBe('KNOWN');
    expect(section.telemetryReadiness.queryFailed).toBe(false);
  });
});