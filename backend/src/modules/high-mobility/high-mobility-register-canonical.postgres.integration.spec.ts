/**
 * HM-P3-A — register HTTP entry → canonical VO convergence (PostgreSQL).
 * Gate: `HM_P3A_REGISTER_CANONICAL_PG=1` (disposable CI DB only).
 */
import {
  BusinessType,
  PrismaClient,
  ProductSlug,
} from '@prisma/client';
import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { HighMobilityRegistrationService } from './high-mobility-registration.service';
import { VehicleRegistrationConvergenceService } from '@modules/vehicle-onboarding/convergence/vehicle-registration-convergence.service';
import { createHmOnlyCanonicalPgHarness } from '@modules/vehicle-onboarding/testing/v2b-hm-only-canonical-pg.harness';
import { ensureOrganizationProductEntitlement } from '@modules/vehicle-onboarding/testing/org-product-test.harness';
import type { RegisterHmOnlyVehicleDto } from './dto/high-mobility.dto';

const run = process.env.HM_P3A_REGISTER_CANONICAL_PG === '1';

async function createOrg(prisma: PrismaClient): Promise<string> {
  const id = randomUUID();
  await prisma.organization.create({
    data: { id, companyName: `HM-P3A ${id.slice(0, 8)}`, businessType: BusinessType.RENTAL },
  });
  await ensureOrganizationProductEntitlement(prisma, id, ProductSlug.RENTAL);
  return id;
}

async function createApprovedHmMirror(prisma: PrismaClient, orgId: string, clearanceStatus: string) {
  const hmId = randomUUID();
  const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
  await prisma.highMobilityVehicle.create({
    data: {
      id: hmId,
      organizationId: orgId,
      vin,
      brand: 'BMW',
      packageType: 'HEALTH',
      sourceMode: 'HM_ONLY',
      clearanceStatus: clearanceStatus as 'APPROVED',
      hmVehicleReference: `hm-ref-${hmId.slice(0, 8)}`,
      registrationState: 'NOT_REGISTERED',
      synqdriveVehicleId: null,
    },
  });
  return { hmId, vin };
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

(run ? describe : describe.skip)('HM-P3-A register → canonical VO (PostgreSQL)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers HM_ONLY through convergence port (success)', async () => {
    const orgId = await createOrg(prisma);
    const { hmId } = await createApprovedHmMirror(prisma, orgId, 'APPROVED');
    const harness = createHmOnlyCanonicalPgHarness(prisma);
    const registration = buildRegistrationService(prisma, harness.hmOnlyCanonical);

    const result = await registration.registerHmOnlyVehicle(hmDto(hmId, orgId), {
      tenantOrganizationId: orgId,
      isMasterAdmin: false,
      actorUserId: null,
    });

    expect(result.success).toBe(true);
    expect(result.synqdriveVehicleId).toBeTruthy();
    const vehicle = await prisma.vehicle.findUnique({ where: { id: result.synqdriveVehicleId! } });
    expect(vehicle?.registryLifecycle).toBe('ACTIVE');
  });

  it('fails closed when clearance is pending (no ACTIVE writer)', async () => {
    const orgId = await createOrg(prisma);
    const { hmId } = await createApprovedHmMirror(prisma, orgId, 'CLEARANCE_PENDING');
    const harness = createHmOnlyCanonicalPgHarness(prisma);
    const registration = buildRegistrationService(prisma, harness.hmOnlyCanonical);

    await expect(
      registration.registerHmOnlyVehicle(hmDto(hmId, orgId), {
        tenantOrganizationId: orgId,
        isMasterAdmin: false,
        actorUserId: null,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('idempotent retry returns same vehicle id', async () => {
    const orgId = await createOrg(prisma);
    const { hmId } = await createApprovedHmMirror(prisma, orgId, 'APPROVED');
    const harness = createHmOnlyCanonicalPgHarness(prisma);
    const registration = buildRegistrationService(prisma, harness.hmOnlyCanonical);
    const access = { tenantOrganizationId: orgId, isMasterAdmin: false, actorUserId: null };
    const dto = hmDto(hmId, orgId);

    const first = await registration.registerHmOnlyVehicle(dto, access);
    const second = await registration.registerHmOnlyVehicle(dto, access);

    expect(second.synqdriveVehicleId).toBe(first.synqdriveVehicleId);
  });
});