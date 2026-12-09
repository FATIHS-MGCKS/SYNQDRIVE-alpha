/**
 * P3-PR3: scheduled publication cancellation (WINDOW-CANCEL*, OD-SCHED-01).
 */
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  BusinessType,
  PrismaClient,
} from '@prisma/client';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { PricebookService } from './pricebook.service';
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
  const name = `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const book = await prisma.billingPriceBook.create({
    data: {
      name,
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

(LIVE ? describe : describe.skip)('P3 scheduled cancellation (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  const prisma = new PrismaClient();
  let authority: PricebookMutationAuthorityService;
  let service: PricebookService;

  beforeAll(() => {
    assertPricebookPublishDisposablePostgres(OPT_IN);
    authority = new PricebookMutationAuthorityService();
    service = new PricebookService(prisma as never, authority);
  });

  afterAll(async () => {
    await authority.onModuleDestroy();
    await prisma.$disconnect();
  });

  it('WINDOW-CANCEL restores predecessor effective_to when cancelling sole future version', async () => {
    const book = await seedBook(prisma, 'P3_WINDOW_CANCEL');
    const current = await seedDraft(prisma, book.id, 1);
    await service.publishVersion(current.id, 'actor', new Date(Date.now() - 30_000));
    const scheduledDraft = await seedDraft(prisma, book.id, 2);
    const boundary = new Date(Date.now() + 3_600_000);
    const scheduled = await service.publishVersion(scheduledDraft.id, 'actor', boundary);
    const predecessor = await prisma.billingPriceVersion.findUniqueOrThrow({
      where: { id: current.id },
    });
    expect(predecessor.effectiveTo?.toISOString()).toBe(boundary.toISOString());

    const cancelled = await authority.cancelScheduledPriceVersion(scheduled.id, 'actor');
    expect(cancelled.status).toBe('ARCHIVED');
    expect(cancelled.cancelledAt).not.toBeNull();

    const predecessorAfter = await prisma.billingPriceVersion.findUniqueOrThrow({
      where: { id: current.id },
    });
    expect(predecessorAfter.effectiveTo).toBeNull();
    expect(predecessorAfter.status).toBe(BillingPriceVersionStatus.ACTIVE);

    const futureCount = await prisma.billingPriceVersion.count({
      where: {
        priceBookId: book.id,
        publishedAt: { not: null },
        cancelledAt: null,
        status: BillingPriceVersionStatus.ACTIVE,
        effectiveFrom: { gt: new Date() },
      },
    });
    expect(futureCount).toBe(0);
  });

  it('WINDOW-CANCEL-MARKER keeps cancelled_at immutable', async () => {
    const book = await seedBook(prisma, 'P3_CANCEL_MARKER');
    const current = await seedDraft(prisma, book.id, 1);
    await service.publishVersion(current.id, 'actor', new Date(Date.now() - 30_000));
    const scheduledDraft = await seedDraft(prisma, book.id, 2);
    const scheduled = await service.publishVersion(
      scheduledDraft.id,
      'actor',
      new Date(Date.now() + 3_600_000),
    );
    await authority.cancelScheduledPriceVersion(scheduled.id, 'actor');
    const marker = await prisma.billingPriceVersion.findUniqueOrThrow({
      where: { id: scheduled.id },
    });
    await expect(
      prisma.billingPriceVersion.update({
        where: { id: scheduled.id },
        data: { cancelledAt: new Date(Date.now() + 60_000) },
      }),
    ).rejects.toThrow();
    expect(marker.cancelledAt).not.toBeNull();
  });

  it('WINDOW-BOUNDARIES still rejects a second future publication after cancellation', async () => {
    const book = await seedBook(prisma, 'P3_WINDOW_BOUND');
    const current = await seedDraft(prisma, book.id, 1);
    await service.publishVersion(current.id, 'actor', new Date(Date.now() - 30_000));
    const firstFuture = await seedDraft(prisma, book.id, 2);
    const boundary = new Date(Date.now() + 3_600_000);
    await service.publishVersion(firstFuture.id, 'actor', boundary);
    await authority.cancelScheduledPriceVersion(firstFuture.id, 'actor');
    const replacement = await seedDraft(prisma, book.id, 3);
    const ok = await service.publishVersion(
      replacement.id,
      'actor',
      new Date(Date.now() + 7_200_000),
    );
    expect(ok.effectiveFrom).not.toBeNull();
    const secondFuture = await seedDraft(prisma, book.id, 4);
    const error = await service
      .publishVersion(secondFuture.id, 'actor', new Date(Date.now() + 10_800_000))
      .catch((caught) => caught);
    expect(errorCode(error)).toBe('FUTURE_PRICE_VERSION_ALREADY_EXISTS');
  });

  it('rejects unsafe cancellation when the scheduled version is referenced', async () => {
    const book = await seedBook(prisma, 'P3_CANCEL_UNSAFE');
    const current = await seedDraft(prisma, book.id, 1);
    await service.publishVersion(current.id, 'actor', new Date(Date.now() - 30_000));
    const scheduledDraft = await seedDraft(prisma, book.id, 2);
    const scheduled = await service.publishVersion(
      scheduledDraft.id,
      'actor',
      new Date(Date.now() + 3_600_000),
    );
    const org = await prisma.organization.create({
      data: { companyName: `Cancel unsafe ${Date.now()}`, businessType: BusinessType.RENTAL },
    });
    await prisma.billingSubscription.create({
      data: {
        organizationId: org.id,
        priceBookId: book.id,
        priceVersionId: scheduled.id,
      },
    });
    const error = await authority
      .cancelScheduledPriceVersion(scheduled.id, 'actor')
      .catch((caught) => caught);
    expect(errorCode(error)).toBe('SCHEDULED_PRICE_CANCELLATION_UNSAFE');
  });
});