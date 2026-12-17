/**
 * HM-P4-B — PostgreSQL current-state persistence (link scope, stale events, concurrency).
 * Gate: `HM_P4B_CURRENT_STATE_PG=1` (disposable CI DB only).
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
import { PrismaService } from '@shared/database/prisma.service';
import { HighMobilityTelemetryCurrentStateService } from './high-mobility-telemetry-current-state.service';
import { assertHmTelemetryPersistenceIdentityScope } from './high-mobility-p4a-telemetry-provenance.util';
import type { HmNormalizedTelemetryDto } from './dto/high-mobility.dto';
import { ensureOrganizationProductEntitlement } from '@modules/vehicle-onboarding/testing/org-product-test.harness';

const run = process.env.HM_P4B_CURRENT_STATE_PG === '1';

function baseNormalized(overrides: Partial<HmNormalizedTelemetryDto> & { messageTimestamp: string }): HmNormalizedTelemetryDto {
  return {
    messageId: overrides.messageId ?? randomUUID(),
    vin: overrides.vin ?? 'VIN000',
    hmVehicleId: overrides.hmVehicleId ?? null,
    topic: overrides.topic ?? 'live/level13/app/vin/data',
    messageTimestamp: overrides.messageTimestamp,
    latitude: overrides.latitude ?? null,
    longitude: overrides.longitude ?? null,
    speedKmh: overrides.speedKmh ?? null,
    ignitionOn: overrides.ignitionOn ?? null,
    odometerId: overrides.odometerId ?? null,
    fuelLevelPercent: overrides.fuelLevelPercent ?? null,
    batteryVoltage: overrides.batteryVoltage ?? null,
    engineCoolantTemperatureC: overrides.engineCoolantTemperatureC ?? null,
    rawSignals: overrides.rawSignals ?? {},
  };
}

async function seedLinkedTelemetryStack(prisma: PrismaClient) {
  const orgId = randomUUID();
  await prisma.organization.create({
    data: { id: orgId, companyName: `HM-P4B ${orgId.slice(0, 6)}`, businessType: BusinessType.RENTAL },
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
      clearanceStatus: 'APPROVED',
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
      sourceType: 'HIGH_MOBILITY',
      sourceSubtype: 'HM_FULL_TELEMETRY',
      sourceReferenceId: hmId,
      isActive: true,
    },
  });

  const svc = new HighMobilityTelemetryCurrentStateService(prisma as unknown as PrismaService);
  return { orgId, vin, hmId, linkId, vehicleId, svc };
}

(run ? describe : describe.skip)('HM-P4-B current-state persistence (PostgreSQL)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('denies VIN-only persistence scope (contract)', () => {
    expect(() =>
      assertHmTelemetryPersistenceIdentityScope({
        vin: 'VIN1',
        authorizedVehicleDataSourceLinkId: null,
        tenantOrganizationId: 'org-1',
      }),
    ).toThrow(/VIN-only/);
  });

  it('persists link-scoped provenance columns', async () => {
    const { orgId, vin, hmId, linkId, svc } = await seedLinkedTelemetryStack(prisma);
    const eventIso = '2026-12-17T12:00:00.000Z';

    await svc.upsertFromNormalized({
      vin,
      hmVehicleId: hmId,
      organizationId: orgId,
      vehicleDataSourceLinkId: linkId,
      messageId: randomUUID(),
      receivedAt: new Date('2026-12-17T12:00:01.000Z'),
      schemaVersion: 'mqtt-v2',
      normalized: baseNormalized({ vin, messageTimestamp: eventIso, speedKmh: 30, rawSignals: { group_a: 1 } }),
    });

    const row = await prisma.hmLatestTelemetryState.findUnique({
      where: { uq_hm_latest_telemetry_vin_app: { vin, appContainerType: 'HM_TELEMETRY_APP' } },
    });
    expect(row?.organizationId).toBe(orgId);
    expect(row?.vehicleDataSourceLinkId).toBe(linkId);
    expect(row?.telemetrySchemaVersion).toBe('mqtt-v2');
    expect(row?.lastEventAt?.toISOString()).toBe(eventIso);
    expect(row?.speedKmh).toBe(30);
  });

  it('rejects stale event-time updates', async () => {
    const { orgId, vin, hmId, linkId, svc } = await seedLinkedTelemetryStack(prisma);

    await svc.upsertFromNormalized({
      vin,
      hmVehicleId: hmId,
      organizationId: orgId,
      vehicleDataSourceLinkId: linkId,
      messageId: randomUUID(),
      receivedAt: new Date(),
      normalized: baseNormalized({ vin, messageTimestamp: '2026-12-17T13:00:00.000Z', speedKmh: 80 }),
    });

    const stale = await svc.upsertFromNormalized({
      vin,
      hmVehicleId: hmId,
      organizationId: orgId,
      vehicleDataSourceLinkId: linkId,
      messageId: randomUUID(),
      receivedAt: new Date(),
      normalized: baseNormalized({ vin, messageTimestamp: '2026-12-17T12:00:00.000Z', speedKmh: 5 }),
    });
    expect(stale.stale).toBe(true);

    const row = await prisma.hmLatestTelemetryState.findUnique({
      where: { uq_hm_latest_telemetry_vin_app: { vin, appContainerType: 'HM_TELEMETRY_APP' } },
    });
    expect(row?.speedKmh).toBe(80);
  });

  it('resolves link only within tenant organization', async () => {
    const { hmId, orgId, svc } = await seedLinkedTelemetryStack(prisma);
    const otherOrg = randomUUID();
    await prisma.organization.create({
      data: { id: otherOrg, companyName: 'other', businessType: BusinessType.RENTAL },
    });
    expect(await svc.resolveActiveFullTelemetryLink(hmId, orgId)).not.toBeNull();
    expect(await svc.resolveActiveFullTelemetryLink(hmId, otherOrg)).toBeNull();
  });

  it('survives parallel upserts with a single row', async () => {
    const { orgId, vin, hmId, linkId, svc } = await seedLinkedTelemetryStack(prisma);
    const base = new Date('2026-12-17T14:00:00.000Z').getTime();

    await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        svc.upsertFromNormalized({
          vin,
          hmVehicleId: hmId,
          organizationId: orgId,
          vehicleDataSourceLinkId: linkId,
          messageId: randomUUID(),
          receivedAt: new Date(),
          normalized: baseNormalized({
            vin,
            messageTimestamp: new Date(base + i * 1000).toISOString(),
            speedKmh: 10 + i,
          }),
        }),
      ),
    );

    const count = await prisma.hmLatestTelemetryState.count({
      where: { vin, appContainerType: 'HM_TELEMETRY_APP' },
    });
    expect(count).toBe(1);
  });
});