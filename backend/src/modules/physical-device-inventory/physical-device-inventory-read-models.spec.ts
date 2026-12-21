/**
 * PDI-PR-003B — read model contract + PDI-T-303 plate omission (merge-blocking).
 */
import {
  PhysicalDeviceIdentityStatus,
  PhysicalDeviceInventoryStatus,
  PhysicalDeviceModelCode,
} from '@prisma/client';
import { PhysicalDeviceInventoryService } from './physical-device-inventory.service';
import type { PrismaService } from '@shared/database/prisma.service';
import { assertPdiReadJsonOmitsPlateFields } from './pdi-read-projection.omission';

describe('PhysicalDeviceInventoryService read models (PDI-PR-003B)', () => {
  const vehicleId = '11111111-1111-1111-1111-111111111111';
  const ownerOrgId = '22222222-2222-2222-2222-222222222222';
  const assignedOrgId = '33333333-3333-3333-3333-333333333333';
  const deviceId = '44444444-4444-4444-4444-444444444444';

  const prismaMock = {
    physicalDevice: {
      findMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
      findUnique: jest.fn(),
    },
    vehicle: {
      findMany: jest.fn(),
    },
    organization: {
      findMany: jest.fn(),
    },
  };

  const identityMonitoringMock = {
    getLiveSnapshot: jest.fn(),
  };

  let service: PhysicalDeviceInventoryService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PhysicalDeviceInventoryService(
      prismaMock as unknown as PrismaService,
      identityMonitoringMock as never,
    );
  });

  function seedVehicleOrgLookups() {
    prismaMock.vehicle.findMany.mockResolvedValue([
      {
        id: vehicleId,
        vehicleName: 'Ops Van',
        make: 'VW',
        model: 'Crafter',
        organizationId: assignedOrgId,
        licensePlate: 'B-PDI 303',
      },
    ]);
    prismaMock.organization.findMany.mockResolvedValue([
      { id: ownerOrgId, companyName: 'Owner Org' },
      { id: assignedOrgId, companyName: 'Assigned Org' },
    ]);
  }

  it('returns stable sort, pagination meta, and vehicle/org projections on list (PDI-T-301/T-302)', async () => {
    const recordedAt = new Date('2026-01-01T00:00:00.000Z');
    prismaMock.physicalDevice.findMany.mockResolvedValue([
      {
        id: deviceId,
        internalInventoryNumber: 'PDI-ALPHA',
        manufacturer: 'Ruptela',
        modelCode: PhysicalDeviceModelCode.RUPTELA_R1,
        serialNumber: 'SN1',
        imei: null,
        ownerOrganizationId: ownerOrgId,
        warehouseLocation: 'WH-1',
        status: PhysicalDeviceInventoryStatus.INSTALLED,
        identityStatus: PhysicalDeviceIdentityStatus.VERIFIED,
        recordedAt,
        assignments: [
          {
            vehicleId,
            organizationId: assignedOrgId,
          },
        ],
      },
    ]);
    prismaMock.physicalDevice.count.mockResolvedValue(3);
    seedVehicleOrgLookups();

    const page = await service.listDevices({
      limit: 1,
      offset: 0,
      sortBy: 'internalInventoryNumber',
      sortOrder: 'asc',
    });

    expect(prismaMock.physicalDevice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ internalInventoryNumber: 'asc' }, { id: 'asc' }],
        take: 1,
        skip: 0,
      }),
    );
    expect(page.total).toBe(3);
    expect(page.limit).toBe(1);
    expect(page.offset).toBe(0);
    expect(page.hasMore).toBe(true);
    expect(page.items[0].currentVehicle).toEqual({
      vehicleId,
      displayLabel: 'Ops Van',
    });
    expect(page.items[0].ownerOrganization).toEqual({
      organizationId: ownerOrgId,
      displayName: 'Owner Org',
    });
    expect(page.items[0].assignedOrganization).toEqual({
      organizationId: assignedOrgId,
      displayName: 'Assigned Org',
    });

    assertPdiReadJsonOmitsPlateFields(page);
    expect(JSON.stringify(page)).not.toContain('B-PDI 303');
  });

  it('embeds projections on assignment history for detail (PDI-T-301)', async () => {
    const recordedAt = new Date('2026-01-02T00:00:00.000Z');
    prismaMock.physicalDevice.findUnique.mockResolvedValue({
      id: deviceId,
      internalInventoryNumber: 'PDI-DETAIL',
      manufacturer: 'Ruptela',
      modelCode: PhysicalDeviceModelCode.RUPTELA_R1,
      serialNumber: 'SN2',
      imei: null,
      ownerOrganizationId: ownerOrgId,
      warehouseLocation: 'WH-2',
      status: PhysicalDeviceInventoryStatus.INSTALLED,
      identityStatus: PhysicalDeviceIdentityStatus.VERIFIED,
      recordedAt,
      intakeNotes: null,
      identityEvidenceJson: null,
      assignments: [
        {
          id: 'asg-1',
          assignmentKind: 'INSTALL',
          vehicleId,
          organizationId: assignedOrgId,
          effectiveFrom: recordedAt,
          effectiveTo: null,
          actorUserId: 'actor',
        },
      ],
      auditEvents: [],
    });
    seedVehicleOrgLookups();

    const detail = await service.getDeviceDetail(deviceId);
    expect(detail.assignmentHistory[0].vehicle).toEqual({
      vehicleId,
      displayLabel: 'Ops Van',
    });
    expect(detail.assignmentHistory[0].organization).toEqual({
      organizationId: assignedOrgId,
      displayName: 'Assigned Org',
    });
    assertPdiReadJsonOmitsPlateFields(detail);
    expect(JSON.stringify(detail)).not.toContain('B-PDI 303');
  });

  it('adds identitySummary headline metrics on summary without device payload (PDI-T-302)', async () => {
    prismaMock.physicalDevice.count.mockResolvedValue(5);
    prismaMock.physicalDevice.groupBy
      .mockResolvedValueOnce([{ status: PhysicalDeviceInventoryStatus.AVAILABLE, _count: { _all: 5 } }])
      .mockResolvedValueOnce([{ modelCode: PhysicalDeviceModelCode.RUPTELA_R1, _count: { _all: 5 } }])
      .mockResolvedValueOnce([{ warehouseLocation: 'WH-1', _count: { _all: 5 } }]);
    identityMonitoringMock.getLiveSnapshot.mockResolvedValue({
      evaluatedAt: '2026-03-01T12:00:00.000Z',
      summary: { matchCount: 2, driftCount: 1, unconfirmedCount: 0 },
      devices: [{ licensePlate: 'SHOULD-NOT-LEAK' }],
    });

    const summary = await service.getStockSummary();
    expect(summary.identitySummary).toEqual({
      evaluatedAt: '2026-03-01T12:00:00.000Z',
      matchCount: 2,
      driftCount: 1,
      unconfirmedCount: 0,
    });
    assertPdiReadJsonOmitsPlateFields(summary);
    expect(JSON.stringify(summary)).not.toContain('SHOULD-NOT-LEAK');
  });

  it('negative JSON assertion helper flags forbidden plate keys (PDI-T-303)', () => {
    expect(() =>
      assertPdiReadJsonOmitsPlateFields({ items: [{ licensePlate: 'X' }] }),
    ).toThrow(/PDI-T-303/);
  });
});