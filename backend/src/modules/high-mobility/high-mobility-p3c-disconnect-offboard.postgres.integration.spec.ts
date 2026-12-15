/**
 * HM-P3-C — disconnect / reconnect / offboard identity + single lifecycle outbox (PostgreSQL).
 * Gate: `HM_P3C_DISCONNECT_OFFBOARD_PG=1` (disposable CI DB only).
 */
import {
  BusinessType,
  DriveType,
  FuelType,
  HealthStatus,
  PrismaClient,
  ProductSlug,
  VehicleRegistryLifecycle,
  VehicleStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { HighMobilityVehicleLinkService } from './high-mobility-vehicle-link.service';
import { createVehicleOffboardingServiceForTests } from '@modules/vehicle-onboarding/testing/vehicle-offboarding-test.harness';
import { ensureOrganizationProductEntitlement } from '@modules/vehicle-onboarding/testing/org-product-test.harness';

const run = process.env.HM_P3C_DISCONNECT_OFFBOARD_PG === '1';

async function createOrg(prisma: PrismaClient): Promise<string> {
  const id = randomUUID();
  await prisma.organization.create({
    data: { id, companyName: `HM-P3C ${id.slice(0, 8)}`, businessType: BusinessType.RENTAL },
  });
  await ensureOrganizationProductEntitlement(prisma, id, ProductSlug.RENTAL);
  return id;
}

async function createApprovedHmMirror(prisma: PrismaClient, orgId: string, vin: string) {
  const hmId = randomUUID();
  await prisma.highMobilityVehicle.create({
    data: {
      id: hmId,
      organizationId: orgId,
      vin,
      brand: 'BMW',
      packageType: 'HEALTH',
      sourceMode: 'HM_ONLY',
      clearanceStatus: 'APPROVED',
      hmVehicleReference: `hm-ref-${hmId.slice(0, 8)}`,
      registrationState: 'NOT_REGISTERED',
      synqdriveVehicleId: null,
      isActive: true,
    },
  });
  return hmId;
}

async function createActiveVehicleWithAssignment(prisma: PrismaClient, orgId: string, vin: string) {
  const vehicleId = randomUUID();
  await prisma.vehicle.create({
    data: {
      id: vehicleId,
      organizationId: orgId,
      vin,
      make: 'BMW',
      model: '330e',
      year: 2023,
      fuelType: FuelType.HYBRID,
      status: VehicleStatus.AVAILABLE,
      healthStatus: HealthStatus.GOOD,
      driveType: DriveType.AWD,
      registryLifecycle: VehicleRegistryLifecycle.ACTIVE,
    },
  });
  await prisma.vehicleOrganizationAssignment.create({
    data: {
      id: randomUUID(),
      vehicleId,
      organizationId: orgId,
      validFrom: new Date(),
      assignmentReason: 'TEST_FIXTURE',
      assignmentSource: 'HM_P3C_TEST',
    },
  });
  return vehicleId;
}

function buildLinkService(prisma: PrismaClient) {
  const signalUsage = {
    isHmHealthActive: async () => false,
    refreshAllSignalGroupsInitial: async () => undefined,
  } as never;
  return new HighMobilityVehicleLinkService(prisma as never, signalUsage);
}

(run ? describe : describe.skip)(
  'HM-P3-C disconnect / offboard identity + single outbox (PostgreSQL)',
  () => {
    let prisma: PrismaClient;
    const offboarding = () => createVehicleOffboardingServiceForTests(prisma);

    beforeAll(async () => {
      prisma = new PrismaClient();
      await prisma.$connect();
    });

    afterAll(async () => {
      await prisma.$disconnect();
    });

    it('P3C-PG-01 disconnect deactivates link, preserves Vehicle.id + ACTIVE lifecycle, appends history', async () => {
      const orgId = await createOrg(prisma);
      const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const hmId = await createApprovedHmMirror(prisma, orgId, vin);
      const vehicleId = await createActiveVehicleWithAssignment(prisma, orgId, vin);
      const links = buildLinkService(prisma);
      const access = { tenantOrganizationId: orgId, isMasterAdmin: false };

      await links.activateHealthLink(hmId, vehicleId, access);
      const historyBefore = await prisma.highMobilityStatusHistory.count({
        where: { highMobilityVehicleId: hmId },
      });

      await links.deactivateHealthLink(vehicleId);

      const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
      expect(vehicle?.registryLifecycle).toBe('ACTIVE');
      expect(vehicle?.id).toBe(vehicleId);

      const inactive = await prisma.vehicleDataSourceLink.findFirst({
        where: { vehicleId, sourceType: 'HIGH_MOBILITY', sourceSubtype: 'HM_HEALTH' },
      });
      expect(inactive?.isActive).toBe(false);
      expect(inactive?.deactivationReason).toBe('HM_HEALTH_DISCONNECTED');

      const hmRow = await prisma.highMobilityVehicle.findUnique({ where: { id: hmId } });
      expect(hmRow?.isLinked).toBe(false);

      expect(
        await prisma.highMobilityStatusHistory.count({ where: { highMobilityVehicleId: hmId } }),
      ).toBeGreaterThan(historyBefore);
      const last = await prisma.highMobilityStatusHistory.findFirst({
        where: { highMobilityVehicleId: hmId, eventType: 'UNLINKED' },
        orderBy: { createdAt: 'desc' },
      });
      expect(last).toBeTruthy();
    });

    it('P3C-PG-02 reconnect after disconnect restores single active HM_HEALTH link', async () => {
      const orgId = await createOrg(prisma);
      const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const hmId = await createApprovedHmMirror(prisma, orgId, vin);
      const vehicleId = await createActiveVehicleWithAssignment(prisma, orgId, vin);
      const links = buildLinkService(prisma);
      const access = { tenantOrganizationId: orgId, isMasterAdmin: false };

      await links.activateHealthLink(hmId, vehicleId, access);
      await links.deactivateHealthLink(vehicleId);
      await links.activateHealthLink(hmId, vehicleId, access);

      expect(
        await prisma.vehicleDataSourceLink.count({
          where: {
            vehicleId,
            sourceType: 'HIGH_MOBILITY',
            sourceSubtype: 'HM_HEALTH',
            isActive: true,
          },
        }),
      ).toBe(1);
      expect(
        await prisma.highMobilityVehicle.findUnique({
          where: { id: hmId },
          select: { isLinked: true, synqdriveVehicleId: true },
        }),
      ).toMatchObject({ isLinked: true, synqdriveVehicleId: vehicleId });
    });

    it('P3C-PG-03 canonical offboard deactivates HM link and emits exactly one VEHICLE_OFFBOARDED outbox row', async () => {
      const orgId = await createOrg(prisma);
      const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const hmId = await createApprovedHmMirror(prisma, orgId, vin);
      const vehicleId = await createActiveVehicleWithAssignment(prisma, orgId, vin);
      const links = buildLinkService(prisma);
      await links.activateHealthLink(hmId, vehicleId, {
        tenantOrganizationId: orgId,
        isMasterAdmin: false,
      });

      const idempotencyKey = randomUUID();
      const beforeOutbox = await prisma.vehicleRegistryLifecycleOutbox.count({
        where: { vehicleId, eventType: 'VEHICLE_OFFBOARDED' },
      });

      const result = await offboarding().offboardVehicle({
        organizationId: orgId,
        vehicleId,
        reason: 'OFFBOARD_SOLD',
        actorUserId: null,
        idempotencyKey,
      });

      expect(result.registryLifecycle).toBe('OFFBOARDED');
      expect(result.vehicleId).toBe(vehicleId);
      expect(
        await prisma.vehicleRegistryLifecycleOutbox.count({
          where: { vehicleId, eventType: 'VEHICLE_OFFBOARDED' },
        }),
      ).toBe(beforeOutbox + 1);

      const link = await prisma.vehicleDataSourceLink.findFirst({
        where: { vehicleId, sourceType: 'HIGH_MOBILITY' },
      });
      expect(link?.isActive).toBe(false);
      expect(link?.deactivationReason).toBe('VEHICLE_OFFBOARDED');
    });

    it('P3C-PG-04 disconnect alone does not write vehicle registry lifecycle outbox events', async () => {
      const orgId = await createOrg(prisma);
      const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const hmId = await createApprovedHmMirror(prisma, orgId, vin);
      const vehicleId = await createActiveVehicleWithAssignment(prisma, orgId, vin);
      const links = buildLinkService(prisma);
      await links.activateHealthLink(hmId, vehicleId, {
        tenantOrganizationId: orgId,
        isMasterAdmin: false,
      });

      const before = await prisma.vehicleRegistryLifecycleOutbox.count({ where: { vehicleId } });
      await links.deactivateHealthLink(vehicleId);
      expect(await prisma.vehicleRegistryLifecycleOutbox.count({ where: { vehicleId } })).toBe(
        before,
      );
    });
  },
);