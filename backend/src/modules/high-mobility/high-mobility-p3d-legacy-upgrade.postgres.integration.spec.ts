/**
 * HM-P3-D — legacy DIMO_PLUS_HM cohort fixtures + upgrade/rollback posture (PostgreSQL).
 * Gate: `HM_P3D_LEGACY_UPGRADE_PG=1` (disposable CI DB only).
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
import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { HighMobilityRegistrationService } from './high-mobility-registration.service';
import { HighMobilityVehicleLinkService } from './high-mobility-vehicle-link.service';
import { VehicleRegistrationConvergenceService } from '@modules/vehicle-onboarding/convergence/vehicle-registration-convergence.service';
import { createHmOnlyCanonicalPgHarness } from '@modules/vehicle-onboarding/testing/v2b-hm-only-canonical-pg.harness';
import { ensureOrganizationProductEntitlement } from '@modules/vehicle-onboarding/testing/org-product-test.harness';
import type { RegisterHmOnlyVehicleDto } from './dto/high-mobility.dto';

const run = process.env.HM_P3D_LEGACY_UPGRADE_PG === '1';

async function createOrg(prisma: PrismaClient): Promise<string> {
  const id = randomUUID();
  await prisma.organization.create({
    data: { id, companyName: `HM-P3D ${id.slice(0, 8)}`, businessType: BusinessType.RENTAL },
  });
  await ensureOrganizationProductEntitlement(prisma, id, ProductSlug.RENTAL);
  return id;
}

async function createHmMirror(
  prisma: PrismaClient,
  orgId: string,
  vin: string,
  sourceMode: 'HM_ONLY' | 'DIMO_PLUS_HM',
  opts?: { registrationState?: string; synqdriveVehicleId?: string | null; isLinked?: boolean },
) {
  const hmId = randomUUID();
  await prisma.highMobilityVehicle.create({
    data: {
      id: hmId,
      organizationId: orgId,
      vin,
      brand: 'BMW',
      packageType: 'HEALTH',
      sourceMode,
      clearanceStatus: 'APPROVED',
      hmVehicleReference: `hm-ref-${hmId.slice(0, 8)}`,
      registrationState: (opts?.registrationState ?? 'NOT_REGISTERED') as 'NOT_REGISTERED',
      synqdriveVehicleId: opts?.synqdriveVehicleId ?? null,
      isLinked: opts?.isLinked ?? false,
      isActive: true,
    },
  });
  return hmId;
}

async function createVehicleWithAssignment(prisma: PrismaClient, orgId: string, vin: string) {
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
      assignmentSource: 'HM_P3D_TEST',
    },
  });
  return vehicleId;
}

async function seedLegacyDualLinkVehicle(
  prisma: PrismaClient,
  orgId: string,
  vin: string,
) {
  const vehicleId = await createVehicleWithAssignment(prisma, orgId, vin);
  const legacyHmId = await createHmMirror(prisma, orgId, vin, 'DIMO_PLUS_HM', {
    registrationState: 'REGISTERED',
    synqdriveVehicleId: vehicleId,
    isLinked: true,
  });
  const dimoId = randomUUID();
  await prisma.$executeRaw`
    INSERT INTO dimo_vehicles (id, external_id, vin, make, model, year, fuel_type, connection_status, created_at, updated_at)
    VALUES (${dimoId}, ${`ext-${dimoId.slice(0, 8)}`}, ${vin}, 'BMW', '330e', 2023, 'HYBRID'::"FuelType", 'CONNECTED'::"DimoConnectionStatus", NOW(), NOW())
  `;
  await prisma.vehicleDataSourceLink.create({
    data: {
      id: randomUUID(),
      vehicleId,
      provider: 'DIMO',
      sourceType: 'DIMO',
      dimoVehicleId: dimoId,
      isActive: true,
    },
  });
  await prisma.vehicleDataSourceLink.create({
    data: {
      id: randomUUID(),
      vehicleId,
      provider: 'HIGH_MOBILITY',
      sourceType: 'HIGH_MOBILITY',
      sourceSubtype: 'HM_HEALTH',
      sourceReferenceId: legacyHmId,
      isActive: true,
    },
  });
  return { vehicleId, legacyHmId };
}

function hmDto(hmId: string, orgId: string): RegisterHmOnlyVehicleDto {
  return {
    hmVehicleId: hmId,
    organizationId: orgId,
    model: '330e',
    year: 2023,
    fuelType: 'HYBRID',
    vehicleType: 'SEDAN',
  };
}

function buildRegistrationService(
  prisma: PrismaClient,
  hmOnlyCanonical: ReturnType<typeof createHmOnlyCanonicalPgHarness>['hmOnlyCanonical'],
) {
  const convergence = new VehicleRegistrationConvergenceService(hmOnlyCanonical);
  const config = {
    get: () => ({
      hmOnlyCanonicalEnabled: true,
      billingSingleRailEnabled: false,
      shadowCompareEnabled: false,
    }),
  } as unknown as ConfigService;
  return new HighMobilityRegistrationService(prisma as never, config, convergence);
}

function buildLinkService(prisma: PrismaClient) {
  const signalUsage = {
    isHmHealthActive: async () => false,
    refreshAllSignalGroupsInitial: async () => undefined,
  } as never;
  return new HighMobilityVehicleLinkService(prisma as never, signalUsage);
}

(run ? describe : describe.skip)(
  'HM-P3-D legacy upgrade / rollback fixtures (PostgreSQL)',
  () => {
    let prisma: PrismaClient;

    beforeAll(async () => {
      prisma = new PrismaClient();
      await prisma.$connect();
    });

    afterAll(async () => {
      await prisma.$disconnect();
    });

    it('P3D-PG-01 legacy dual-link fixture preserves distinct DIMO + HM writers (no silent survivor)', async () => {
      const orgId = await createOrg(prisma);
      const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const { vehicleId, legacyHmId } = await seedLegacyDualLinkVehicle(prisma, orgId, vin);

      const activeHm = await prisma.vehicleDataSourceLink.count({
        where: { vehicleId, sourceType: 'HIGH_MOBILITY', isActive: true },
      });
      const activeDimo = await prisma.vehicleDataSourceLink.count({
        where: { vehicleId, sourceType: 'DIMO', isActive: true },
      });
      expect(activeHm).toBe(1);
      expect(activeDimo).toBe(1);

      const legacy = await prisma.highMobilityVehicle.findUnique({ where: { id: legacyHmId } });
      expect(legacy?.sourceMode).toBe('DIMO_PLUS_HM');
      expect(legacy?.synqdriveVehicleId).toBe(vehicleId);
    });

    it('P3D-PG-02 canonical register rejects DIMO_PLUS_HM operational mirror', async () => {
      const orgId = await createOrg(prisma);
      const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const legacyHmId = await createHmMirror(prisma, orgId, vin, 'DIMO_PLUS_HM');
      const harness = createHmOnlyCanonicalPgHarness(prisma);
      const registration = buildRegistrationService(prisma, harness.hmOnlyCanonical);

      await expect(
        registration.registerHmOnlyVehicle(hmDto(legacyHmId, orgId), {
          tenantOrganizationId: orgId,
          isMasterAdmin: false,
          actorUserId: null,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P3D-PG-03 upgrade path: HM_ONLY canonical register alongside historical DIMO_PLUS_HM row (distinct VIN)', async () => {
      const orgId = await createOrg(prisma);
      const legacyVin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const upgradeVin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      await createHmMirror(prisma, orgId, legacyVin, 'DIMO_PLUS_HM', {
        registrationState: 'REGISTERED',
        isLinked: true,
      });
      const hmOnlyId = await createHmMirror(prisma, orgId, upgradeVin, 'HM_ONLY');
      const harness = createHmOnlyCanonicalPgHarness(prisma);
      const registration = buildRegistrationService(prisma, harness.hmOnlyCanonical);

      const result = await registration.registerHmOnlyVehicle(hmDto(hmOnlyId, orgId), {
        tenantOrganizationId: orgId,
        isMasterAdmin: false,
        actorUserId: null,
      });
      expect(result.success).toBe(true);
      expect(result.synqdriveVehicleId).toBeTruthy();

      const activeHmOnlyMirrors = await prisma.highMobilityVehicle.count({
        where: {
          organizationId: orgId,
          packageType: 'HEALTH',
          sourceMode: 'HM_ONLY',
          isActive: true,
          registrationState: 'REGISTERED',
        },
      });
      expect(activeHmOnlyMirrors).toBe(1);
    });

    it('P3D-PG-04 rollback posture: disconnect canonical link leaves legacy DIMO_PLUS_HM history intact', async () => {
      const orgId = await createOrg(prisma);
      const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      await createHmMirror(prisma, orgId, vin, 'DIMO_PLUS_HM', {
        registrationState: 'REGISTERED',
        isLinked: false,
      });
      const hmOnlyId = await createHmMirror(prisma, orgId, vin, 'HM_ONLY');
      const vehicleId = await createVehicleWithAssignment(prisma, orgId, vin);
      const links = buildLinkService(prisma);
      await links.activateHealthLink(hmOnlyId, vehicleId, {
        tenantOrganizationId: orgId,
        isMasterAdmin: false,
      });
      await links.deactivateHealthLink(vehicleId);

      const legacyAfter = await prisma.highMobilityVehicle.findFirst({
        where: { organizationId: orgId, vin, sourceMode: 'DIMO_PLUS_HM' },
      });
      expect(legacyAfter?.isActive).toBe(true);
      expect(legacyAfter?.registrationState).toBe('REGISTERED');

      const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
      expect(vehicle?.registryLifecycle).toBe('ACTIVE');
      expect(vehicle?.id).toBe(vehicleId);
    });

    it('P3D-PG-05 cross-tenant legacy fixture does not register against foreign org', async () => {
      const orgA = await createOrg(prisma);
      const orgB = await createOrg(prisma);
      const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const hmOnlyB = await createHmMirror(prisma, orgB, vin, 'HM_ONLY');
      const harness = createHmOnlyCanonicalPgHarness(prisma);
      const registration = buildRegistrationService(prisma, harness.hmOnlyCanonical);

      await expect(
        registration.registerHmOnlyVehicle(hmDto(hmOnlyB, orgB), {
          tenantOrganizationId: orgA,
          isMasterAdmin: false,
          actorUserId: null,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  },
);