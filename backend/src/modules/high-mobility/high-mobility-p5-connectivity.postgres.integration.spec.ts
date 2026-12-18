/**
 * HM-P5 — PostgreSQL projection smoke (VDC runtime bridge).
 * Gate: `HM_P5_CONNECTIVITY_PG=1`.
 */
import {
  BusinessType,
  DriveType,
  FuelType,
  HealthStatus,
  HmClearanceStatus,
  PrismaClient,
  ProductSlug,
  VehicleRegistryLifecycle,
  VehicleStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@shared/database/prisma.service';
import { VehicleConnectivityRuntimeProjectionService } from '../dimo/device-connection-episode-resolution/vehicle-connectivity-runtime-projection.service';
import { ProviderLinkState } from '../vehicles/connectivity/domain/connectivity-domain.types';
import { ensureOrganizationProductEntitlement } from '@modules/vehicle-onboarding/testing/org-product-test.harness';

const run = process.env.HM_P5_CONNECTIVITY_PG === '1';

(run ? describe : describe.skip)('HM-P5 connectivity projection (PostgreSQL)', () => {
  let prisma: PrismaClient;
  let projection: VehicleConnectivityRuntimeProjectionService;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL required for HM P5 connectivity PG');
    }
    prisma = new PrismaClient();
    await prisma.$connect();
    projection = new VehicleConnectivityRuntimeProjectionService(prisma as unknown as PrismaService);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function seedHmOnlyVehicle(clearanceStatus: HmClearanceStatus) {
    const orgId = randomUUID();
    await prisma.organization.create({
      data: {
        id: orgId,
        companyName: `HM-P5 ${orgId.slice(0, 6)}`,
        businessType: BusinessType.RENTAL,
      },
    });
    await ensureOrganizationProductEntitlement(prisma, orgId, ProductSlug.RENTAL);

    const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const vehicleId = randomUUID();
    await prisma.vehicle.create({
      data: {
        id: vehicleId,
        organizationId: orgId,
        vin,
        make: 'BMW',
        model: 'i4',
        year: 2024,
        fuelType: FuelType.ELECTRIC,
        status: VehicleStatus.AVAILABLE,
        healthStatus: HealthStatus.GOOD,
        driveType: DriveType.RWD,
        registryLifecycle: VehicleRegistryLifecycle.ACTIVE,
      },
    });

    const hmId = randomUUID();
    await prisma.highMobilityVehicle.create({
      data: {
        id: hmId,
        organizationId: orgId,
        vin,
        brand: 'BMW',
        packageType: 'FULL_TELEMETRY',
        appContainerType: 'HM_TELEMETRY_APP',
        sourceMode: 'HM_ONLY',
        clearanceStatus,
        hmVehicleReference: `hm-ref-${hmId.slice(0, 8)}`,
        registrationState: 'NOT_REGISTERED',
        synqdriveVehicleId: vehicleId,
        isLinked: true,
        isActive: true,
      },
    });

    const linkId = randomUUID();
    await prisma.vehicleDataSourceLink.create({
      data: {
        id: linkId,
        vehicleId,
        provider: 'HIGH_MOBILITY',
        sourceType: 'HIGH_MOBILITY',
        sourceSubtype: 'HM_FULL_TELEMETRY',
        sourceReferenceId: hmId,
        isActive: true,
      },
    });

    return { orgId, vehicleId, vin, linkId };
  }

  it('P5-PG-01 projects HM_ONLY vehicle with approved clearance + latest telemetry', async () => {
    const { orgId, vehicleId, vin, linkId } = await seedHmOnlyVehicle(
      HmClearanceStatus.APPROVED,
    );
    const now = new Date();
    await prisma.hmLatestTelemetryState.create({
      data: {
        vin,
        appContainerType: 'HM_TELEMETRY_APP',
        organizationId: orgId,
        vehicleDataSourceLinkId: linkId,
        lastReceivedAt: now,
        lastEventAt: now,
        latitude: 48.1,
        longitude: 11.5,
        speedKmh: 42,
        odometerKm: 5000,
      },
    });

    const runtime = await projection.projectForVehicle(orgId, vehicleId);
    expect(runtime.providerLinkState).toBe(ProviderLinkState.ACTIVE);
    expect(runtime.telemetryState).toBe('live');
    expect(runtime.evidence.openUnpluggedEpisode).toBe(false);
    expect(runtime.activeEpisodeId).toBeNull();
    expect(runtime.deviceBindingId).toBe(linkId);
  });

  it('P5-PG-02 pending clearance without telemetry stays non-fabricated', async () => {
    const { orgId, vehicleId } = await seedHmOnlyVehicle(
      HmClearanceStatus.CLEARANCE_PENDING,
    );
    const runtime = await projection.projectForVehicle(orgId, vehicleId);
    expect(runtime.providerLinkState).toBe(ProviderLinkState.REAUTH_REQUIRED);
    expect(runtime.telemetryState).toBe('no_signal');
  });
});