/**
 * P2 closeout — C01 draft archive, C02 publication tier integrity (PostgreSQL).
 */
import { HttpException } from '@nestjs/common';
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  PrismaClient,
} from '@prisma/client';
import { Pool } from 'pg';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';
import { syncPriceBookVersionCounterForTest } from './testing/pricebook-version-counter-test.util';

const OPT_IN = 'PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

function pgConnectionString() {
  const parsed = new URL(process.env.DATABASE_URL!);
  parsed.searchParams.delete('schema');
  return parsed.toString();
}

async function withPgPool<T>(fn: (pool: Pool) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: pgConnectionString() });
  try {
    return await fn(pool);
  } finally {
    await pool.end();
  }
}

async function seedBook(prisma: PrismaClient, prefix: string) {
  const key = `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const catalog = await prisma.billingCatalogProduct.create({
    data: {
      key,
      name: key,
      productRole: BillingProductRole.BASE_PLAN,
      status: 'ACTIVE',
    },
  });
  const book = await prisma.billingPriceBook.create({
    data: {
      name: key,
      productKey: key,
      billingProductId: catalog.id,
      currency: 'EUR',
    },
  });
  await syncPriceBookVersionCounterForTest(prisma, book.id);
  return { book, catalog };
}

async function seedDraft(prisma: PrismaClient, bookId: string) {
  return prisma.billingPriceVersion.create({
    data: {
      priceBookId: bookId,
      versionNumber: 1,
      versionLabel: 'v1',
      status: BillingPriceVersionStatus.DRAFT,
      tierMode: BillingTierMode.VOLUME,
      tiers: {
        create: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 1000, sortOrder: 0 }],
      },
    },
    include: { tiers: true },
  });
}

(LIVE ? describe : describe.skip)('P2 closeout (postgres)', () => {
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

  describe('C01 draft archive regression', () => {
    it('archives an eligible never-published draft via archiveDraftVersion with audit', async () => {
      const { book } = await seedBook(prisma, 'C01_ARCHIVE');
      const draft = await seedDraft(prisma, book.id);
      const archived = await authority.archiveDraftVersion(draft.id, 'c01-actor');
      expect(archived.status).toBe(BillingPriceVersionStatus.ARCHIVED);
      expect(archived.publishedAt).toBeNull();

      const persisted = await prisma.billingPriceVersion.findUniqueOrThrow({
        where: { id: draft.id },
      });
      expect(persisted.status).toBe(BillingPriceVersionStatus.ARCHIVED);
      expect(persisted.publishedAt).toBeNull();
      expect(persisted.publishedByUserId).toBeNull();

      const audit = await prisma.billingAuditLog.findFirst({
        where: { entityId: draft.id, action: 'PRICE_VERSION_ARCHIVED' },
        orderBy: { createdAt: 'desc' },
      });
      expect(audit?.actorUserId).toBe('c01-actor');
    });
  });

  describe('C02 database publication integrity', () => {
    it('rejects direct SQL first publication when tiers overlap', async () => {
      const { book } = await seedBook(prisma, 'C02_OVERLAP');
      const draft = await prisma.billingPriceVersion.create({
        data: {
          priceBookId: book.id,
          versionNumber: 1,
          versionLabel: 'overlap',
          status: BillingPriceVersionStatus.DRAFT,
          tierMode: BillingTierMode.VOLUME,
          tiers: {
            create: [
              { minVehicles: 1, maxVehicles: 10, unitPriceCents: 100, sortOrder: 0 },
              { minVehicles: 5, maxVehicles: null, unitPriceCents: 200, sortOrder: 1 },
            ],
          },
        },
      });

      await expect(
        withPgPool((pool) =>
          pool.query(
            `UPDATE billing_price_versions
             SET status = 'ACTIVE',
                 published_at = transaction_timestamp(),
                 published_by_user_id = 'adversary',
                 updated_at = transaction_timestamp()
             WHERE id = $1`,
            [draft.id],
          ),
        ),
      ).rejects.toMatchObject({ code: '23506' });
    });

    it('rejects direct SQL first publication when the first tier does not start at 1', async () => {
      const { book } = await seedBook(prisma, 'C02_MIN');
      const draft = await prisma.billingPriceVersion.create({
        data: {
          priceBookId: book.id,
          versionNumber: 1,
          versionLabel: 'bad-min',
          status: BillingPriceVersionStatus.DRAFT,
          tierMode: BillingTierMode.VOLUME,
          tiers: {
            create: [{ minVehicles: 2, maxVehicles: null, unitPriceCents: 100, sortOrder: 0 }],
          },
        },
      });

      await expect(
        withPgPool((pool) =>
          pool.query(
            `UPDATE billing_price_versions
             SET status = 'ACTIVE',
                 published_at = transaction_timestamp(),
                 published_by_user_id = 'adversary',
                 updated_at = transaction_timestamp()
             WHERE id = $1`,
            [draft.id],
          ),
        ),
      ).rejects.toMatchObject({ code: '23506' });
    });

    it('allows authority publication with allowUnpriced while the database accepts null tier prices', async () => {
      const { book } = await seedBook(prisma, 'C02_UNPRICED');
      const draft = await prisma.billingPriceVersion.create({
        data: {
          priceBookId: book.id,
          versionNumber: 1,
          versionLabel: 'unpriced',
          status: BillingPriceVersionStatus.DRAFT,
          tierMode: BillingTierMode.VOLUME,
          tiers: {
            create: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: null, sortOrder: 0 }],
          },
        },
      });

      const denied = await authority
        .publishVersion(draft.id, {
          actorUserId: 'c02-actor',
          allowUnpriced: false,
        })
        .catch((error: unknown) => error);
      expect(denied).toBeInstanceOf(HttpException);
      expect((denied as HttpException).getResponse()).toMatchObject({
        code: 'PRICE_TIER_VALIDATION_FAILED',
      });

      const published = await authority.publishVersion(draft.id, {
        actorUserId: 'c02-actor',
        allowUnpriced: true,
      });
      expect(published.status).toBe(BillingPriceVersionStatus.ACTIVE);
      expect(published.publishedAt).not.toBeNull();
    });
  });
});