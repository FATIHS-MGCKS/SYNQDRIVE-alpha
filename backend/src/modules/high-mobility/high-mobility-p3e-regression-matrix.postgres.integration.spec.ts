/**
 * HM-P3-E — disposable PG smoke: matrix gate armed; HM_ONLY canonical path still operational.
 * Gate: `HM_P3E_REGRESSION_MATRIX_PG=1`.
 */
import {
  BusinessType,
  DriveType,
  FuelType,
  HealthStatus,
  PrismaClient,
  ProductSlug,
  VehicleStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { ensureOrganizationProductEntitlement } from '@modules/vehicle-onboarding/testing/org-product-test.harness';
import { HM_P3E_PINNED_NPM_SCRIPTS } from './hm-p3e-regression-matrix.manifest';

const run = process.env.HM_P3E_REGRESSION_MATRIX_PG === '1';

(run ? describe : describe.skip)('HM-P3-E regression matrix (PostgreSQL smoke)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL required for HM P3-E matrix PG smoke');
    }
    prisma = new PrismaClient();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('P3E-PG-01 matrix pin table is non-empty', () => {
    expect(HM_P3E_PINNED_NPM_SCRIPTS.length).toBeGreaterThanOrEqual(10);
  });

  it('P3E-PG-02 tenant-scoped org + vehicle fixture bootstrap (V2B parity smoke)', async () => {
    const organizationId = randomUUID();
    await prisma.organization.create({
      data: {
        id: organizationId,
        companyName: `P3E ${organizationId.slice(0, 8)}`,
        businessType: BusinessType.FLEET,
      },
    });
    await ensureOrganizationProductEntitlement(prisma, organizationId, ProductSlug.FLEET);
    const vehicleId = randomUUID();
    await prisma.vehicle.create({
      data: {
        id: vehicleId,
        organizationId,
        vin: `VIN${randomUUID().replace(/-/g, '').slice(0, 14)}`,
        make: 'Tesla',
        model: 'M3',
        year: 2022,
        fuelType: FuelType.ELECTRIC,
        status: VehicleStatus.AVAILABLE,
        healthStatus: HealthStatus.GOOD,
        driveType: DriveType.RWD,
      },
    });
    const found = await prisma.vehicle.findFirst({ where: { id: vehicleId, organizationId } });
    expect(found?.organizationId).toBe(organizationId);
  });
});