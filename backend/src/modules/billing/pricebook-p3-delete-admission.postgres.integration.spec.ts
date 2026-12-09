/**
 * P3-PR4: DeleteDraftPriceVersion service admission (no HTTP route).
 */
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  BusinessType,
  PrismaClient,
} from '@prisma/client';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';
import { syncPriceBookVersionCounterForTest } from './testing/pricebook-version-counter-test.util';

const OPT_IN = 'PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

function errorCode(error: unknown) {
  return (error as { response?: { code?: string }; code?: string })?.response?.code
    ?? (error as { code?: string })?.code;
}

async function rentalCatalog(prisma: PrismaClient) {
  return prisma.billingCatalogProduct.upsert({
    where: { key: 'RENTAL' },
    create: {
      key: 'RENTAL',
      name: 'RENTAL',
      productRole: BillingProductRole.BASE_PLAN,
    },
    update: {},
  });
}

async function seedBook(prisma: PrismaClient, prefix: string) {
  const catalog = await rentalCatalog(prisma);
  const book = await prisma.billingPriceBook.create({
    data: {
      name: `${prefix}_${Date.now()}`,
      productKey: 'RENTAL',
      billingProductId: catalog.id,
      currency: 'EUR',
    },
  });
  await syncPriceBookVersionCounterForTest(prisma, book.id);
  return book;
}

async function seedDraft(prisma: PrismaClient, bookId: string, versionNumber = 1) {
  const version = await prisma.billingPriceVersion.create({
    data: {
      priceBookId: bookId,
      versionNumber,
      versionLabel: `v${versionNumber}`,
      status: BillingPriceVersionStatus.DRAFT,
      tierMode: BillingTierMode.VOLUME,
      tiers: {
        create: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 1000, sortOrder: 0 }],
      },
    },
    include: { tiers: true },
  });
  await syncPriceBookVersionCounterForTest(prisma, bookId);
  return version;
}

(LIVE ? describe : describe.skip)('P3 draft delete admission (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  const prisma = new PrismaClient();
  let authority: PricebookMutationAuthorityService;

  beforeAll(() => {
    assertPricebookPublishDisposablePostgres(OPT_IN);
    authority = new PricebookMutationAuthorityService();
  });

  afterAll(async () => {
    await authority.onModuleDestroy();
    await prisma.$disconnect();
  });

  it('OWN-01 removes an unreferenced never-published draft row', async () => {
    const book = await seedBook(prisma, 'P3_DELETE_OK');
    const draft = await seedDraft(prisma, book.id);
    const tiersBefore = await prisma.billingPriceTier.count({
      where: { priceVersionId: draft.id },
    });
    expect(tiersBefore).toBeGreaterThan(0);
    const result = await authority.deleteDraftVersion(draft.id, 'actor');
    expect(result.deleted).toBe(true);
    expect(await prisma.billingPriceVersion.findUnique({ where: { id: draft.id } })).toBeNull();
    expect(await prisma.billingPriceTier.count({ where: { priceVersionId: draft.id } })).toBe(0);
    const audit = await prisma.billingAuditLog.findFirst({
      where: { entityId: draft.id, action: 'PRICE_VERSION_DRAFT_DELETED' },
    });
    expect(audit).not.toBeNull();
  });

  it('OWN-01 rejects delete when subscription references exist', async () => {
    const book = await seedBook(prisma, 'P3_DELETE_REF');
    const draft = await seedDraft(prisma, book.id);
    const org = await prisma.organization.create({
      data: { companyName: `Delete ref ${Date.now()}`, businessType: BusinessType.RENTAL },
    });
    await prisma.billingSubscription.create({
      data: {
        organizationId: org.id,
        priceBookId: book.id,
        priceVersionId: draft.id,
      },
    });
    const error = await authority.deleteDraftVersion(draft.id, 'actor').catch((caught) => caught);
    expect(errorCode(error)).toBe('PRICE_VERSION_REFERENCED');
    expect(await prisma.billingPriceVersion.findUnique({ where: { id: draft.id } })).not.toBeNull();
  });
});