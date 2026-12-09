/**
 * P2 D01–D03 targeted closure — PostgreSQL regressions (disposable DB only).
 */
import { HttpException } from '@nestjs/common';
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  PrismaClient,
} from '@prisma/client';
import { Pool, PoolClient } from 'pg';
import { interceptPoolConnectQueries } from './testing/pricebook-pool-query-mock';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';
import { syncPriceBookVersionCounterForTest } from './testing/pricebook-version-counter-test.util';

const OPT_IN = 'PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

function errorCode(error: unknown): string | undefined {
  if (!(error instanceof HttpException)) return undefined;
  const response = error.getResponse();
  return typeof response === 'object' && response !== null && 'code' in response
    ? String((response as { code: unknown }).code)
    : undefined;
}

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

(LIVE ? describe : describe.skip)('P2 targeted closure (postgres)', () => {
  jest.setTimeout(180_000);
  const prisma = new PrismaClient();

  beforeAll(() => {
    assertPricebookPublishDisposablePostgres(OPT_IN);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('D01 tier continuity gap', () => {
    it('rejects direct SQL publication when tiers have a gap (1–10 then 12–unlimited)', async () => {
      const { book } = await seedBook(prisma, 'D01_GAP');
      const draft = await prisma.billingPriceVersion.create({
        data: {
          priceBookId: book.id,
          versionNumber: 1,
          versionLabel: 'gapped',
          status: BillingPriceVersionStatus.DRAFT,
          tierMode: BillingTierMode.VOLUME,
          tiers: {
            create: [
              { minVehicles: 1, maxVehicles: 10, unitPriceCents: 100, sortOrder: 0 },
              { minVehicles: 12, maxVehicles: null, unitPriceCents: 200, sortOrder: 1 },
            ],
          },
        },
      });

      const error = await withPgPool((pool) =>
        pool
          .query(
            `UPDATE billing_price_versions
             SET status = 'ACTIVE',
                 published_at = transaction_timestamp(),
                 published_by_user_id = 'adversary',
                 updated_at = transaction_timestamp()
             WHERE id = $1`,
            [draft.id],
          )
          .then(() => null)
          .catch((caught: unknown) => caught),
      );
      expect(error).toMatchObject({ code: '23506' });
      expect(String((error as Error).message ?? '')).toMatch(/gaps between tier ranges/i);
    });
  });

  describe('D02 closed draft lifecycle', () => {
    it('rejects never-published ARCHIVED → DRAFT reactivation via direct SQL', async () => {
      const authority = new PricebookMutationAuthorityService();
      try {
        const { book } = await seedBook(prisma, 'D02_REACTIVATE');
        const draft = await prisma.billingPriceVersion.create({
          data: {
            priceBookId: book.id,
            versionNumber: 1,
            versionLabel: 'archived-draft',
            status: BillingPriceVersionStatus.DRAFT,
            tierMode: BillingTierMode.VOLUME,
            tiers: {
              create: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 100, sortOrder: 0 }],
            },
          },
        });
        await authority.archiveDraftVersion(draft.id, 'd02-actor');

        await expect(
          prisma.billingPriceVersion.update({
            where: { id: draft.id },
            data: { status: BillingPriceVersionStatus.DRAFT },
          }),
        ).rejects.toThrow();

        await expect(
          prisma.billingPriceVersion.update({
            where: { id: draft.id },
            data: { status: BillingPriceVersionStatus.ACTIVE },
          }),
        ).rejects.toThrow();
      } finally {
        await authority.onModuleDestroy();
      }
    });
  });

  describe('D03 connection acquisition safety', () => {
    it('releases a late pool client after checkout timeout without leaking connections', async () => {
      const authority = new PricebookMutationAuthorityService();
      const pool = (authority as unknown as { getPool: () => Pool }).getPool();
      const baselineTotal = pool.totalCount;
      const baselineIdle = pool.idleCount;
      const nativeConnect = Pool.prototype.connect as (this: Pool) => Promise<PoolClient>;
      const slowConnectSpy = jest.spyOn(Pool.prototype, 'connect').mockImplementation(function (this: Pool) {
        return new Promise<PoolClient>((resolve, reject) => {
          setTimeout(() => {
            nativeConnect.call(this).then(resolve, reject);
          }, 250);
        });
      });

      try {
        const { book } = await seedBook(prisma, 'D03_LATE');
        const draft = await prisma.billingPriceVersion.create({
          data: {
            priceBookId: book.id,
            versionNumber: 1,
            versionLabel: 'pool',
            status: BillingPriceVersionStatus.DRAFT,
            tierMode: BillingTierMode.VOLUME,
          },
        });

        const routingError = await authority
          .routePriceBookIdForVersion(draft.id, performance.now() + 40)
          .catch((caught: unknown) => caught);
        expect(errorCode(routingError)).toBe('CONCURRENT_PRICE_BOOK_MUTATION');

        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(pool.totalCount).toBeLessThanOrEqual(baselineTotal + 1);
        expect(pool.idleCount).toBeGreaterThanOrEqual(baselineIdle);

        slowConnectSpy.mockRestore();
        const bookId = await authority.routePriceBookIdForVersion(
          draft.id,
          performance.now() + 2_000,
        );
        expect(bookId).toBe(book.id);
      } finally {
        slowConnectSpy.mockRestore();
        await authority.onModuleDestroy();
      }
    });

    it('recovers the pool after repeated checkout timeouts while one mutation holds the sole connection', async () => {
      process.env.PRICEBOOK_MUTATION_POOL_SIZE = '1';
      const authority = new PricebookMutationAuthorityService();
      const pool = (authority as unknown as { getPool: () => Pool }).getPool();
      const baselineTotal = pool.totalCount;

      try {
        const { book } = await seedBook(prisma, 'D03_EXHAUST');
        const draft = await prisma.billingPriceVersion.create({
          data: {
            priceBookId: book.id,
            versionNumber: 1,
            versionLabel: 'hold',
            status: BillingPriceVersionStatus.DRAFT,
            tierMode: BillingTierMode.VOLUME,
          },
        });

        const holdDeadline = performance.now() + 8_000;
        const holdPromise = authority.withBookMutation(
          book.id,
          async () => {
            await new Promise((resolve) => setTimeout(resolve, 2_500));
            return 'held';
          },
          holdDeadline,
        );

        await new Promise((resolve) => setTimeout(resolve, 120));

        for (let attempt = 0; attempt < 3; attempt += 1) {
          const timedOut = await authority
            .routePriceBookIdForVersion(draft.id, performance.now() + 40)
            .catch((caught: unknown) => caught);
          expect(errorCode(timedOut)).toBe('CONCURRENT_PRICE_BOOK_MUTATION');
        }

        await holdPromise;
        expect(pool.totalCount).toBeLessThanOrEqual(baselineTotal + 1);

        const recoveredBookId = await authority.routePriceBookIdForVersion(
          draft.id,
          performance.now() + 2_000,
        );
        expect(recoveredBookId).toBe(book.id);
      } finally {
        delete process.env.PRICEBOOK_MUTATION_POOL_SIZE;
        await authority.onModuleDestroy();
      }
    });

    it('discards the pool connection when session reset fails during release', async () => {
      const authority = new PricebookMutationAuthorityService();
      const resetSpy = interceptPoolConnectQueries(({ sql, args, originalQuery }) => {
        if (String(sql).includes('RESET statement_timeout')) {
          throw new Error('reset failed');
        }
        return originalQuery(...(args as Parameters<typeof originalQuery>));
      });
      try {
        const { book } = await seedBook(prisma, 'D03_RESET');
        const draft = await prisma.billingPriceVersion.create({
          data: {
            priceBookId: book.id,
            versionNumber: 1,
            versionLabel: 'reset',
            status: BillingPriceVersionStatus.DRAFT,
            tierMode: BillingTierMode.VOLUME,
          },
        });

        const bookId = await authority.routePriceBookIdForVersion(
          draft.id,
          performance.now() + 2_000,
        );
        expect(bookId).toBe(book.id);

        const again = await authority.routePriceBookIdForVersion(
          draft.id,
          performance.now() + 2_000,
        );
        expect(again).toBe(book.id);
      } finally {
        resetSpy.mockRestore();
        await authority.onModuleDestroy();
      }
    });
  });
});