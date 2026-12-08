/**
 * P2 Final Seal-B — explicit B02–B05 PostgreSQL certification (disposable DB only).
 * B01/B06/B07 are attested via evidence + CI gate metadata, not inferred from Seal-A.
 */
import { HttpException, HttpStatus } from '@nestjs/common';
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  BusinessType,
  PrismaClient,
} from '@prisma/client';
import { Pool, PoolClient } from 'pg';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';

const LIVE = process.env.PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION === '1';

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
    assertPricebookPublishDisposablePostgres();
    authority = new PricebookMutationAuthorityService();
  });

  afterAll(async () => {
    await authority.onModuleDestroy();
    await prisma.$disconnect();
  });

  describe('B02 aborted transaction recovery', () => {
    it('rolls back authoritative mutation state when the operation faults before COMMIT', async () => {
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
        expect(persisted.versionLabel).toBe('v1');
        expect(persisted.lockVersion).toBe(0);
        expect(persisted.tiers[0]!.unitPriceCents).toBe(4242);
      } finally {
        await executePg(`
          DROP TRIGGER IF EXISTS p2_seal_b02_fail_audit_trg ON billing_audit_logs;
          DROP FUNCTION IF EXISTS p2_seal_b02_fail_audit();
        `);
      }
    });
  });

  describe('B03 COMMIT outcome classification', () => {
    it('surfaces PRICEBOOK_MUTATION_OUTCOME_UNKNOWN when COMMIT cannot be confirmed', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B03');
      const draft = await seedDraft(prisma, book.id);
      const original = PoolClient.prototype.query;
      let sawCommit = false;
      const spy = jest.spyOn(PoolClient.prototype, 'query').mockImplementation(async function (
        this: PoolClient,
        ...args: unknown[]
      ) {
        const sql = String(args[0] ?? '');
        if (sql.trim() === 'COMMIT') {
          sawCommit = true;
          throw new Error('connection terminated unexpectedly');
        }
        return original.apply(this, args as never);
      });
      try {
        const caught = await authority
          .saveDraftVersion(
            draft.id,
            {
              lockVersion: 0,
              versionLabel: 'b03',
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
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe('B04 complete mutation deadline enforcement', () => {
    it('exhausts the shared monotonic budget while waiting on the raw-key advisory lock', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B04');
      const blockerPool = new Pool({ connectionString: pgConnectionString() });
      const blocker = await blockerPool.connect();
      try {
        await blocker.query('SELECT pg_advisory_lock(hashtext($1))', [book.id]);
        const started = performance.now();
        const error = await authority
          .withBookMutation(book.id, async () => 'impossible')
          .catch((caught) => caught);
        expect(errorCode(error)).toBe('CONCURRENT_PRICE_BOOK_MUTATION');
        expect(performance.now() - started).toBeLessThan(1_100);
      } finally {
        await blocker.query('SELECT pg_advisory_unlock(hashtext($1))', [book.id]);
        blocker.release();
        await blockerPool.end();
      }
    });
  });

  describe('B05 database publication authority', () => {
    it('allows published_at only through the authoritative publish path', async () => {
      const { book } = await seedBook(prisma, 'SEAL_B05');
      const draft = await seedDraft(prisma, book.id);
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_price_versions SET published_at = now() WHERE id = $1::uuid`,
          draft.id,
        ),
      ).rejects.toThrow();
      const published = await authority.publishVersion(draft.id, { actorUserId: 'actor-seal-b' });
      expect(published.status).toBe(BillingPriceVersionStatus.ACTIVE);
      const row = await prisma.billingPriceVersion.findUniqueOrThrow({ where: { id: draft.id } });
      expect(row.publishedAt).not.toBeNull();
    });
  });
});