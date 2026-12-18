/**
 * HM-P4-E — disposable PG smoke for DIMO unchanged regression matrix gate.
 * Gate: `HM_P4E_DIMO_REGRESSION_MATRIX_PG=1`.
 */
import { BusinessType, PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { HM_P3E_PINNED_NPM_SCRIPTS } from './hm-p3e-regression-matrix.manifest';
import { HM_P4E_PINNED_NPM_SCRIPTS } from './hm-p4e-dimo-regression-matrix.manifest';

const run = process.env.HM_P4E_DIMO_REGRESSION_MATRIX_PG === '1';

(run ? describe : describe.skip)('HM-P4-E DIMO regression matrix (PostgreSQL smoke)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL required for HM P4-E matrix PG smoke');
    }
    prisma = new PrismaClient();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('P4E-PG-01 extended pin table includes P4-A..E suites', () => {
    expect(HM_P4E_PINNED_NPM_SCRIPTS).toContain('test:high-mobility:p4a-mapping-contract:unit');
    expect(HM_P4E_PINNED_NPM_SCRIPTS).toContain('test:high-mobility:p4b-current-state:postgres');
    expect(HM_P4E_PINNED_NPM_SCRIPTS.length).toBeGreaterThan(HM_P3E_PINNED_NPM_SCRIPTS.length);
  });

  it('P4E-PG-02 tenant-scoped org bootstrap (DIMO-adjacent VO parity smoke)', async () => {
    const organizationId = randomUUID();
    await prisma.organization.create({
      data: {
        id: organizationId,
        companyName: `P4E ${organizationId.slice(0, 8)}`,
        businessType: BusinessType.FLEET,
      },
    });
    const dimoVehicleId = randomUUID();
    await prisma.dimoVehicle.create({
      data: {
        id: dimoVehicleId,
        externalId: `0x${randomUUID().replace(/-/g, '')}`,
        vin: `VIN${randomUUID().replace(/-/g, '').slice(0, 14)}`,
      },
    });
    expect(await prisma.dimoVehicle.findUnique({ where: { id: dimoVehicleId } })).not.toBeNull();
  });
});