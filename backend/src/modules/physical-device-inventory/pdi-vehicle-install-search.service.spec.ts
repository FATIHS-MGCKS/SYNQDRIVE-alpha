import { PdiVehicleInstallSearchService } from './pdi-vehicle-install-search.service';
import type { PrismaService } from '@shared/database/prisma.service';

jest.mock('@modules/vehicles/vehicles-operational-query.util', () => ({
  buildRegisteredOperationalWherePdiInstallPicker: jest.fn(() => ({ registryLifecycle: 'ACTIVE' })),
}));

describe('PdiVehicleInstallSearchService (PDI-T-404)', () => {
  const findManyVehicles = jest.fn();
  const countVehicles = jest.fn();
  const findManyAssignments = jest.fn();
  const prisma = {
    vehicle: {
      findMany: findManyVehicles,
      count: countVehicles,
    },
    physicalDeviceAssignment: {
      findMany: findManyAssignments,
    },
  } as unknown as PrismaService;

  let service: PdiVehicleInstallSearchService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new PdiVehicleInstallSearchService(prisma);
  });

  it('uses plate-free displayLabel and caps limit', async () => {
    findManyVehicles.mockResolvedValue([
      {
        id: 'v-open',
        vehicleName: 'Fleet Tiguan',
        make: 'VW',
        model: 'Tiguan',
        licensePlate: 'B-AB 1234',
        organizationId: 'org-1',
        organization: { companyName: 'Org One' },
      },
      {
        id: 'v-busy',
        vehicleName: null,
        make: 'Ford',
        model: 'Transit',
        licensePlate: 'B-CD 5678',
        organizationId: 'org-1',
        organization: { companyName: 'Org One' },
      },
    ]);
    countVehicles.mockResolvedValue(2);
    findManyAssignments.mockResolvedValue([{ vehicleId: 'v-busy' }]);

    const result = await service.searchForInstall({ q: 'tig', limit: 99 });

    expect(findManyVehicles).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 50,
        skip: 0,
      }),
    );
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toEqual({
      vehicleId: 'v-open',
      displayLabel: 'Fleet Tiguan',
      organizationId: 'org-1',
      organizationName: 'Org One',
    });
    expect(JSON.stringify(result)).not.toContain('B-AB 1234');
    expect(JSON.stringify(result)).not.toMatch(/licensePlate/i);
  });

  it('does not copy VO-style plate-first displayTitle into displayLabel', async () => {
    findManyVehicles.mockResolvedValue([
      {
        id: 'v-1',
        vehicleName: null,
        make: 'VW',
        model: 'Golf',
        licensePlate: 'B-XX 123',
        organizationId: 'org-1',
        organization: { companyName: 'Org' },
      },
    ]);
    countVehicles.mockResolvedValue(1);
    findManyAssignments.mockResolvedValue([]);

    const result = await service.searchForInstall({ limit: 10 });
    expect(result.data[0].displayLabel).toBe('VW Golf');
    expect(JSON.stringify(result)).not.toContain('B-XX 123');
    expect(result.data[0]).not.toHaveProperty('licensePlate');
  });
});