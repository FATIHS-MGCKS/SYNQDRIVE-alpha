/**
 * HM-P3-B — exclusive provider link + cross-tenant identity (PostgreSQL).
 * Gate: `HM_P3B_EXCLUSIVITY_IDENTITY_PG=1` (disposable CI DB only).
 */
import {
  BusinessType,
  FuelType,
  PrismaClient,
  ProductSlug,
  VehicleRegistryLifecycle,
  VehicleStatus,
  HealthStatus,
  DriveType,
} from '@prisma/client';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { HighMobilityRegistrationService } from './high-mobility-registration.service';
import { HighMobilityVehicleLinkService } from './high-mobility-vehicle-link.service';
import { VehicleRegistrationConvergenceService } from '@modules/vehicle-onboarding/convergence/vehicle-registration-convergence.service';
import { createHmOnlyCanonicalPgHarness } from '@modules/vehicle-onboarding/testing/v2b-hm-only-canonical-pg.harness';
import { ensureOrganizationProductEntitlement } from '@modules/vehicle-onboarding/testing/org-product-test.harness';
import type { RegisterHmOnlyVehicleDto } from './dto/high-mobility.dto';

const run = process.env.HM_P3B_EXCLUSIVITY_IDENTITY_PG === '1';

async function createOrg(prisma: PrismaClient): Promise<string> {
  const id = randomUUID();
  await prisma.organization.create({
    data: { id, companyName: `HM-P3B ${id.slice(0, 8)}`, businessType: BusinessType.RENTAL },
  });
  await ensureOrganizationProductEntitlement(prisma, id, ProductSlug.RENTAL);
  return id;
}

async function createApprovedHmMirror(
  prisma: PrismaClient,
  orgId: string,
  opts?: { vin?: string; clearanceStatus?: string },
) {
  const hmId = randomUUID();
  const vin = opts?.vin ?? `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
  await prisma.highMobilityVehicle.create({
    data: {
      id: hmId,
      organizationId: orgId,
      vin,
      brand: 'BMW',
      packageType: 'HEALTH',
      sourceMode: 'HM_ONLY',
      clearanceStatus: (opts?.clearanceStatus ?? 'APPROVED') as 'APPROVED',
      hmVehicleReference: `hm-ref-${hmId.slice(0, 8)}`,
      registrationState: 'NOT_REGISTERED',
      synqdriveVehicleId: null,
      isActive: true,
    },
  });
  return { hmId, vin };
}

async function createActiveVehicle(prisma: PrismaClient, orgId: string, vin: string) {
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
  return vehicleId;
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
  const signalUsage = { isHmHealthActive: async () => false } as never;
  return new HighMobilityVehicleLinkService(prisma as never, signalUsage);
}

(run ? describe : describe.skip)('HM-P3-B exclusivity + cross-tenant identity (PostgreSQL)', () => {
  let prisma: PrismaClient;
  let prismaB: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient();
    prismaB = new PrismaClient();
    await prisma.$connect();
    await prismaB.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await prismaB.$disconnect();
  });

  it('P3B-PG-01 concurrent HM_ONLY register serializes to one vehicle', async () => {
    const orgId = await createOrg(prisma);
    const { hmId } = await createApprovedHmMirror(prisma, orgId);
    const harnessA = createHmOnlyCanonicalPgHarness(prisma);
    const harnessB = createHmOnlyCanonicalPgHarness(prismaB);
    const regA = buildRegistrationService(prisma, harnessA.hmOnlyCanonical);
    const regB = buildRegistrationService(prismaB, harnessB.hmOnlyCanonical);
    const dto = hmDto(hmId, orgId);
    const access = { tenantOrganizationId: orgId, isMasterAdmin: false, actorUserId: null };

    const [r1, r2] = await Promise.allSettled([
      regA.registerHmOnlyVehicle(dto, access),
      regB.registerHmOnlyVehicle(dto, access),
    ]);
    const successes = [r1, r2].filter((r) => r.status === 'fulfilled') as PromiseFulfilledResult<
      Awaited<ReturnType<typeof regA.registerHmOnlyVehicle>>
    >[];
    expect(successes.length).toBe(1);
    const vehicleId = successes[0]!.value.synqdriveVehicleId!;
    expect(await prisma.vehicle.count({ where: { organizationId: orgId } })).toBe(1);
    expect(
      await prisma.vehicleDataSourceLink.count({
        where: { vehicleId, sourceType: 'HIGH_MOBILITY', isActive: true },
      }),
    ).toBe(1);
  });

  it('P3B-PG-02 rejects cross-tenant HM_ONLY register (no org-B vehicle)', async () => {
    const orgA = await createOrg(prisma);
    const orgB = await createOrg(prisma);
    const { hmId } = await createApprovedHmMirror(prisma, orgA);
    const harness = createHmOnlyCanonicalPgHarness(prisma);
    const registration = buildRegistrationService(prisma, harness.hmOnlyCanonical);

    await expect(
      registration.registerHmOnlyVehicle(hmDto(hmId, orgB), {
        tenantOrganizationId: orgB,
        isMasterAdmin: false,
        actorUserId: null,
      }),
    ).rejects.toThrow();
    expect(await prisma.vehicle.count({ where: { organizationId: orgB } })).toBe(0);
  });

  it('P3B-PG-03 activateHealthLink rejects cross-tenant vehicle', async () => {
    const orgA = await createOrg(prisma);
    const orgB = await createOrg(prisma);
    const { hmId, vin } = await createApprovedHmMirror(prisma, orgA);
    const vehicleB = await createActiveVehicle(prisma, orgB, vin);
    const links = buildLinkService(prisma);

    await expect(
      links.activateHealthLink(hmId, vehicleB, { tenantOrganizationId: orgB, isMasterAdmin: false }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      await prisma.vehicleDataSourceLink.count({
        where: { vehicleId: vehicleB, sourceType: 'HIGH_MOBILITY', isActive: true },
      }),
    ).toBe(0);
  });

  it('P3B-PG-04 second active HM health link on same vehicle is rejected', async () => {
    const orgId = await createOrg(prisma);
    const { hmId: hm1, vin } = await createApprovedHmMirror(prisma, orgId);
    const { hmId: hm2 } = await createApprovedHmMirror(prisma, orgId, { vin });
    const vehicleId = await createActiveVehicle(prisma, orgId, vin);
    const links = buildLinkService(prisma);
    const access = { tenantOrganizationId: orgId, isMasterAdmin: false };

    await links.activateHealthLink(hm1, vehicleId, access);
    await expect(links.activateHealthLink(hm2, vehicleId, access)).rejects.toBeInstanceOf(ConflictException);
    expect(
      await prisma.vehicleDataSourceLink.count({
        where: { vehicleId, sourceType: 'HIGH_MOBILITY', sourceSubtype: 'HM_HEALTH', isActive: true },
      }),
    ).toBe(1);
  });

  it('P3B-PG-05 checkAvailabilityForOrganization fails closed across tenants', async () => {
    const orgA = await createOrg(prisma);
    const orgB = await createOrg(prisma);
    const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const { hmId } = await createApprovedHmMirror(prisma, orgA, { vin });
    const harness = createHmOnlyCanonicalPgHarness(prisma);
    const registration = buildRegistrationService(prisma, harness.hmOnlyCanonical);
    await registration.registerHmOnlyVehicle(hmDto(hmId, orgA), {
      tenantOrganizationId: orgA,
      isMasterAdmin: false,
      actorUserId: null,
    });
    const links = buildLinkService(prisma);
    const forB = await links.checkAvailabilityForOrganization(vin, orgB, false);
    expect(forB.available).toBe(false);
    expect(forB.linkedVehicleId).toBeNull();
  });

  it('P3B-PG-06 concurrent health link activation converges to one active link', async () => {
    const orgId = await createOrg(prisma);
    const { hmId, vin } = await createApprovedHmMirror(prisma, orgId);
    const vehicleId = await createActiveVehicle(prisma, orgId, vin);
    const linksA = buildLinkService(prisma);
    const linksB = buildLinkService(prismaB);
    const access = { tenantOrganizationId: orgId, isMasterAdmin: false };

    const [a, b] = await Promise.allSettled([
      linksA.activateHealthLink(hmId, vehicleId, access),
      linksB.activateHealthLink(hmId, vehicleId, access),
    ]);
    const ok = [a, b].filter((r) => r.status === 'fulfilled');
    expect(ok.length).toBe(1);
    expect(
      await prisma.vehicleDataSourceLink.count({
        where: { vehicleId, sourceType: 'HIGH_MOBILITY', isActive: true },
      }),
    ).toBe(1);
  });
});