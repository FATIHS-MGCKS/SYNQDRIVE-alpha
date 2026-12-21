import { PdiVehicleInstallSearchService } from './pdi-vehicle-install-search.service';
import type { VehiclesOperationalService } from '@modules/vehicles/vehicles-operational.service';
import type { PrismaService } from '@shared/database/prisma.service';

describe('PdiVehicleInstallSearchService (PDI-T-404)', () => {
  const vehiclesOperational = {
    findAllOperational: jest.fn(),
  } as unknown as jest.Mocked<VehiclesOperationalService>;

  const findManyAssignments = jest.fn();
  const prisma = {
    physicalDeviceAssignment: {
      findMany: findManyAssignments,
    },
  } as unknown as PrismaService;

  let service: PdiVehicleInstallSearchService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new PdiVehicleInstallSearchService(prisma, vehiclesOperational);
  });

  it('delegates to VO operational read with ACTIVE registered scope and caps limit', async () => {
    vehiclesOperational.findAllOperational.mockResolvedValue({
      data: [
        {
          vehicleId: 'v-open',
          displayTitle: 'VW Tiguan',
          make: 'VW',
          model: 'Tiguan',
          organizationId: 'org-1',
          organizationName: 'Org One',
        },
        {
          vehicleId: 'v-busy',
          displayTitle: 'Busy Van',
          make: 'Ford',
          model: 'Transit',
          organizationId: 'org-1',
          organizationName: 'Org One',
        },
      ],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    } as Awaited<ReturnType<VehiclesOperationalService['findAllOperational']>>);

    findManyAssignments.mockResolvedValue([{ vehicleId: 'v-busy' }]);

    const result = await service.searchForInstall({ q: 'tig', limit: 99 });

    expect(vehiclesOperational.findAllOperational).toHaveBeenCalledWith(
      expect.objectContaining({
        q: 'tig',
        limit: 50,
        registrationState: 'registered',
        registryLifecycle: 'ACTIVE',
      }),
    );
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toEqual({
      vehicleId: 'v-open',
      displayLabel: 'VW Tiguan',
      organizationId: 'org-1',
      organizationName: 'Org One',
    });
    expect(JSON.stringify(result)).not.toMatch(/licensePlate/i);
  });

  it('omits licensePlate from response rows (default-deny plate policy)', async () => {
    vehiclesOperational.findAllOperational.mockResolvedValue({
      data: [
        {
          vehicleId: 'v-1',
          displayTitle: 'Plate Test',
          make: 'VW',
          model: 'Golf',
          licensePlate: 'B-XX 123',
          organizationId: 'org-1',
          organizationName: 'Org',
        },
      ],
      meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
    } as Awaited<ReturnType<VehiclesOperationalService['findAllOperational']>>);

    findManyAssignments.mockResolvedValue([]);

    const result = await service.searchForInstall({ limit: 10 });
    expect(result.data[0]).not.toHaveProperty('licensePlate');
    expect(JSON.stringify(result)).not.toContain('B-XX');
  });
});