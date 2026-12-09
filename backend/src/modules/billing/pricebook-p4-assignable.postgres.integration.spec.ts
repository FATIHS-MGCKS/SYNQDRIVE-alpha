/**
 * P4-PR1: RC-14 assignable price-version authority (PostgreSQL).
 */
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  PrismaClient,
} from '@prisma/client';
import { PriceVersionAssignabilityService } from './price-version-assignability.service';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { PricebookService } from './pricebook.service';
import { SubscriptionLifecycleErrorCode } from './domain/subscription-lifecycle';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';
import { syncPriceBookVersionCounterForTest } from './testing/pricebook-version-counter-test.util';

const OPT_IN = 'PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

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
  });
  await syncPriceBookVersionCounterForTest(prisma, bookId);
  return version;
}

(LIVE ? describe : describe.skip)('P4 assignable price versions (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  const prisma = new PrismaClient();
  let assignability: PriceVersionAssignabilityService;
  let authority: PricebookMutationAuthorityService;
  let pricebook: PricebookService;

  beforeAll(() => {
    assertPricebookPublishDisposablePostgres(OPT_IN);
    assignability = new PriceVersionAssignabilityService(prisma as never);
    authority = new PricebookMutationAuthorityService();
    pricebook = new PricebookService(prisma as never, authority);
  });

  afterAll(async () => {
    await authority.onModuleDestroy();
    await prisma.$disconnect();
  });

  it('RC-14 rejects unpublished DRAFT targets with PRICE_VERSION_NOT_ASSIGNABLE', async () => {
    const book = await seedBook(prisma, 'P4_RC14_DRAFT');
    const draft = await seedDraft(prisma, book.id);
    await expect(
      assignability.assertPriceVersionAssignable(draft.id, { priceBookId: book.id }),
    ).rejects.toMatchObject({
      response: { code: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_ASSIGNABLE },
    });
  });

  it('RC-14 accepts published ACTIVE versions inside the effective window', async () => {
    const book = await seedBook(prisma, 'P4_RC14_ACTIVE');
    const draft = await seedDraft(prisma, book.id);
    const publishedAt = new Date(Date.now() - 60_000);
    await pricebook.publishVersion(draft.id, 'actor', publishedAt);
    const eligible = await assignability.assertPriceVersionAssignable(draft.id, {
      priceBookId: book.id,
      assignAt: new Date(),
    });
    expect(eligible.status).toBe('ACTIVE');
    expect(eligible.publishedAt).not.toBeNull();
  });

  it('RC-14 rejects cancelled scheduled futures', async () => {
    const book = await seedBook(prisma, 'P4_RC14_CANCEL');
    const current = await seedDraft(prisma, book.id, 1);
    await pricebook.publishVersion(current.id, 'actor', new Date(Date.now() - 120_000));
    const futureDraft = await seedDraft(prisma, book.id, 2);
    const futureFrom = new Date(Date.now() + 3_600_000);
    const scheduled = await pricebook.publishVersion(futureDraft.id, 'actor', futureFrom);
    await authority.cancelScheduledPriceVersion(scheduled.id, 'actor');
    await expect(
      assignability.assertPriceVersionAssignable(scheduled.id, {
        priceBookId: book.id,
        assignAt: futureFrom,
      }),
    ).rejects.toMatchObject({
      response: { code: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_ASSIGNABLE },
    });
  });
});