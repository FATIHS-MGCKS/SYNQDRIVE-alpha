/**
 * P2 Final Seal-B — B02–B05 PostgreSQL certification (disposable DB only).
 */
import { HttpException, HttpStatus } from '@nestjs/common';
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  PrismaClient,
} from '@prisma/client';
import { Pool } from 'pg';
import {
  PRICEBOOK_MUTATION_BUDGET_MS,
  PRICEBOOK_MUTATION_CLEANUP_BUDGET_MS,
  PricebookMutationAuthorityService,
} from './pricebook-mutation-authority.service';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';

const OPT_IN = 'PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

function pgConnectionString() {
  const parsed = new URL(process.env.DATABASE_URL!);
  parsed.searchParams.delete('schema');
  return parsed.toString();
}

async function executePg(sql: string) {
  const pool = new Pool({ connectionString: pgConnectionString() });
  try {
    await pool.query(sql);
  } finally {
    await pool.end();
  }
}

function errorCode(error: unknown): string | undefined {
  if (!(error instanceof HttpException)) return undefined;
  const response = error.getResponse();
  return typeof response === 'object' && response
    ? (response as { code?: string }).code
    : undefined;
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
  return { book, catalog };
}

async function seedDraft(prisma: PrismaClient, bookId: string, unitPriceCents = 1000) {
  return prisma.billingPriceVersion.create({
    data: {
      priceBookId: bookId,
      versionNumber: 1,
      versionLabel: 'v1',
      status: BillingPriceVersionStatus.DRAFT,
      tierMode: BillingTierMode.VOLUME,
      tiers: {
        create: [{ minVehicles: 1, maxVehicles: null, unitPriceCents, sortOrder: 0 }],
      },
    },
    include: { tiers: true },
  });
}

(LIVE ? describe : describe.skip)('P2 Final Seal-B (postgres)', () => {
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

  describe('B02 aborted transaction recovery', () => {
    it('rolls back authoritative mutation state, releases the lock, and reuses the pool', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B02');
      const draft = await seedDraft(prisma, book.id, 4242);
      await executePg(`
        CREATE OR REPLACE FUNCTION p2_seal_b02_fail_audit()
        RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.action = 'PRICE_DRAFT_SAVED' THEN
            RAISE EXCEPTION 'seal b02 injected audit failure';
          END IF;
          RETURN NEW;
        END;
        $$;
        CREATE TRIGGER p2_seal_b02_fail_audit_trg
        BEFORE INSERT ON billing_audit_logs
        FOR EACH ROW EXECUTE FUNCTION p2_seal_b02_fail_audit();
      `);
      try {
        await expect(
          authority.saveDraftVersion(
            draft.id,
            {
              lockVersion: 0,
              versionLabel: 'must-not-persist',
              effectiveFrom: null,
              tierMode: BillingTierMode.VOLUME,
              tiers: [{ minVehicles: 1, unitPriceCents: 1, sortOrder: 0 }],
            },
            'actor-seal-b',
          ),
        ).rejects.toThrow('seal b02 injected audit failure');
        const persisted = await prisma.billingPriceVersion.findUniqueOrThrow({
          where: { id: draft.id },
          include: { tiers: true },
        });
        expect(persisted).toMatchObject({
          versionLabel: 'v1',
          lockVersion: 0,
        });
        expect(persisted.tiers[0]!.unitPriceCents).toBe(4242);

        await expect(
          authority.saveDraftVersion(
            draft.id,
            {
              lockVersion: 0,
              versionLabel: 'reused-connection',
              effectiveFrom: null,
              tierMode: BillingTierMode.VOLUME,
              tiers: [{ minVehicles: 1, unitPriceCents: 5252, sortOrder: 0 }],
            },
            'actor-seal-b',
          ),
        ).resolves.toMatchObject({ versionLabel: 'reused-connection' });

        const probePool = new Pool({ connectionString: pgConnectionString() });
        const acquired = await probePool.query<{ ok: boolean }>(
          'SELECT pg_try_advisory_lock(hashtext($1)) AS ok',
          [book.id],
        );
        expect(acquired.rows[0]?.ok).toBe(true);
        await probePool.query('SELECT pg_advisory_unlock(hashtext($1))', [book.id]);
        await probePool.end();
      } finally {
        await executePg(`
          DROP TRIGGER IF EXISTS p2_seal_b02_fail_audit_trg ON billing_audit_logs;
          DROP FUNCTION IF EXISTS p2_seal_b02_fail_audit();
        `);
      }
    });
  });

  describe('B03 COMMIT outcome classification', () => {
    it('retries a full transaction when COMMIT returns a serialization failure', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B03_RETRY');
      const draft = await seedDraft(prisma, book.id);
      let commitAttempts = 0;
      const connect = Pool.prototype.connect;
      const connectSpy = jest.spyOn(Pool.prototype, 'connect').mockImplementation(async function (
        this: Pool,
      ) {
        const client = await connect.call(this);
        const originalQuery = client.query.bind(client);
        client.query = (async (...args: unknown[]) => {
          const sql = String(args[0] ?? '');
          if (sql.trim() === 'COMMIT') {
            commitAttempts += 1;
            if (commitAttempts === 1) {
              throw Object.assign(new Error('serialization failure'), { code: '40001' });
            }
          }
          return originalQuery(...(args as Parameters<typeof originalQuery>));
        }) as typeof client.query;
        return client;
      });
      try {
        await expect(
          authority.saveDraftVersion(
            draft.id,
            {
              lockVersion: 0,
              versionLabel: 'commit-retry',
              effectiveFrom: null,
              tierMode: BillingTierMode.VOLUME,
              tiers: [{ minVehicles: 1, unitPriceCents: 1000, sortOrder: 0 }],
            },
            'actor',
          ),
        ).resolves.toMatchObject({ versionLabel: 'commit-retry' });
        expect(commitAttempts).toBe(2);
      } finally {
        connectSpy.mockRestore();
      }
    });

    it('maps deferred integrity failures at COMMIT to PUBLISHED_PRICE_INTEGRITY_VIOLATION', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B03_DEFERRED');
      const draft = await seedDraft(prisma, book.id);
      await executePg(`
        CREATE OR REPLACE FUNCTION p2_seal_b03_deferred_integrity()
        RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'seal b03 deferred integrity' USING ERRCODE = '23506';
        END;
        $$;
        CREATE CONSTRAINT TRIGGER p2_seal_b03_deferred_integrity_trg
        AFTER UPDATE ON billing_price_versions
        DEFERRABLE INITIALLY DEFERRED
        FOR EACH ROW EXECUTE FUNCTION p2_seal_b03_deferred_integrity();
      `);
      try {
        const error = await authority
          .withBookMutation(book.id, async (client) => {
            await client.query(
              `UPDATE billing_price_versions
               SET version_label = $2, updated_at = transaction_timestamp()
               WHERE id = $1`,
              [draft.id, 'deferred-touch'],
            );
            return 'done';
          })
          .catch((caught: unknown) => caught);
        expect(errorCode(error)).toBe('PUBLISHED_PRICE_INTEGRITY_VIOLATION');
      } finally {
        await executePg(`
          DROP TRIGGER IF EXISTS p2_seal_b03_deferred_integrity_trg ON billing_price_versions;
          DROP FUNCTION IF EXISTS p2_seal_b03_deferred_integrity();
        `);
      }
    });

    it('surfaces PRICEBOOK_MUTATION_OUTCOME_UNKNOWN only for ambiguous COMMIT transport faults', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B03_UNKNOWN');
      const draft = await seedDraft(prisma, book.id);
      let sawCommit = false;
      const connect = Pool.prototype.connect;
      const connectSpy = jest.spyOn(Pool.prototype, 'connect').mockImplementation(async function (
        this: Pool,
      ) {
        const client = await connect.call(this);
        const originalQuery = client.query.bind(client);
        client.query = (async (...args: unknown[]) => {
          const sql = String(args[0] ?? '');
          if (sql.trim() === 'COMMIT') {
            sawCommit = true;
            throw new Error('connection terminated unexpectedly');
          }
          return originalQuery(...(args as Parameters<typeof originalQuery>));
        }) as typeof client.query;
        return client;
      });
      try {
        const caught = await authority
          .saveDraftVersion(
            draft.id,
            {
              lockVersion: 0,
              versionLabel: 'b03-transport',
              effectiveFrom: null,
              tierMode: BillingTierMode.VOLUME,
              tiers: [{ minVehicles: 1, unitPriceCents: 1000, sortOrder: 0 }],
            },
            'actor',
          )
          .catch((error: unknown) => error);
        expect(sawCommit).toBe(true);
        expect(errorCode(caught)).toBe('PRICEBOOK_MUTATION_OUTCOME_UNKNOWN');
        expect((caught as HttpException).getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
        const row = await prisma.billingPriceVersion.findUniqueOrThrow({ where: { id: draft.id } });
        expect(row.versionLabel).toBe('v1');
      } finally {
        connectSpy.mockRestore();
      }
    });
  });

  describe('B04 complete mutation deadline enforcement', () => {
    it('enforces the shared 750ms business budget while waiting on the raw-key advisory lock', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B04');
      const blockerPool = new Pool({ connectionString: pgConnectionString() });
      const blocker = await blockerPool.connect();
      try {
        await blocker.query('SELECT pg_advisory_lock(hashtext($1))', [book.id]);
        const started = performance.now();
        const error = await authority
          .withBookMutation(book.id, async () => 'impossible')
          .catch((caught) => caught);
        const businessElapsed = performance.now() - started;
        expect(errorCode(error)).toBe('CONCURRENT_PRICE_BOOK_MUTATION');
        expect(businessElapsed).toBeGreaterThan(PRICEBOOK_MUTATION_BUDGET_MS - 150);
        expect(businessElapsed).toBeLessThan(
          PRICEBOOK_MUTATION_BUDGET_MS + PRICEBOOK_MUTATION_CLEANUP_BUDGET_MS + 100,
        );
      } finally {
        await blocker.query('SELECT pg_advisory_unlock(hashtext($1))', [book.id]);
        blocker.release();
        await blockerPool.end();
      }
    });

    it('starts the monotonic budget before version-to-book routing', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B04_ROUTE');
      const draft = await seedDraft(prisma, book.id);
      const blockerPool = new Pool({ connectionString: pgConnectionString() });
      const blocker = await blockerPool.connect();
      try {
        await blocker.query('SELECT pg_advisory_lock(hashtext($1))', [book.id]);
        const started = performance.now();
        const error = await authority
          .saveDraftVersion(
            draft.id,
            {
              lockVersion: 0,
              versionLabel: 'late',
              effectiveFrom: null,
              tierMode: BillingTierMode.VOLUME,
              tiers: [{ minVehicles: 1, unitPriceCents: 1, sortOrder: 0 }],
            },
            'actor',
          )
          .catch((caught) => caught);
        const elapsed = performance.now() - started;
        expect(errorCode(error)).toBe('CONCURRENT_PRICE_BOOK_MUTATION');
        expect(elapsed).toBeLessThan(
          PRICEBOOK_MUTATION_BUDGET_MS + PRICEBOOK_MUTATION_CLEANUP_BUDGET_MS + 150,
        );
      } finally {
        await blocker.query('SELECT pg_advisory_unlock(hashtext($1))', [book.id]);
        blocker.release();
        await blockerPool.end();
      }
    });
  });

  describe('B05 database publication authority', () => {
    it('rejects direct publication marker forgery and invalid first-publication transitions', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B05_FORGE');
      const draft = await seedDraft(prisma, book.id);
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_price_versions SET published_at = now() WHERE id = $1::uuid`,
          draft.id,
        ),
      ).rejects.toThrow();
      await executePg(
        `SELECT set_config('synqdrive.pricebook.publish_version_id', '${draft.id}', false)`,
      );
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_price_versions SET published_at = now() WHERE id = $1::uuid`,
          draft.id,
        ),
      ).rejects.toThrow();
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_price_versions SET status = 'ACTIVE' WHERE id = $1::uuid`,
          draft.id,
        ),
      ).rejects.toThrow();
    });

    it('rejects publishing a draft without tiers and allows the authoritative publish path', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B05_TIERS');
      const emptyDraft = await prisma.billingPriceVersion.create({
        data: {
          priceBookId: book.id,
          versionNumber: 1,
          versionLabel: 'empty',
          status: BillingPriceVersionStatus.DRAFT,
          tierMode: BillingTierMode.VOLUME,
        },
      });
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_price_versions
           SET status = 'ACTIVE', published_at = now(), published_by_user_id = gen_random_uuid()
           WHERE id = $1::uuid`,
          emptyDraft.id,
        ),
      ).rejects.toThrow();

      const draft = await seedDraft(prisma, book.id);
      const published = await authority.publishVersion(draft.id, { actorUserId: 'actor-seal-b' });
      expect(published.status).toBe(BillingPriceVersionStatus.ACTIVE);
    });

    it('rejects published price-book identity mutation after first publication', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B05_PARENT');
      const draft = await seedDraft(prisma, book.id);
      const published = await authority.publishVersion(draft.id, { actorUserId: 'actor' });
      expect(published.status).toBe(BillingPriceVersionStatus.ACTIVE);
      await expect(
        prisma.billingPriceBook.update({
          where: { id: book.id },
          data: { currency: 'USD' },
        }),
      ).rejects.toThrow();
    });
  });
});