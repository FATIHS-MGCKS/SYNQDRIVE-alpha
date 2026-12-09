/**
 * P3-PR1: monotonic version counter allocator (disposable PostgreSQL only).
 */
import { HttpException } from '@nestjs/common';
import {
  BillingProductRole,
  BillingTierMode,
  PrismaClient,
} from '@prisma/client';
import { Pool } from 'pg';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { PricebookService } from './pricebook.service';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';

const OPT_IN = 'PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

function pgConnectionString() {
  const parsed = new URL(process.env.DATABASE_URL!);
  parsed.searchParams.delete('schema');
  return parsed.toString();
}

function errorCode(error: unknown): string | undefined {
  if (!(error instanceof HttpException)) return undefined;
  const response = error.getResponse();
  return typeof response === 'object' && response
    ? (response as { code?: string }).code
    : undefined;
}

async function executePg(sql: string) {
  const pool = new Pool({ connectionString: pgConnectionString() });
  try {
    await pool.query(sql);
  } finally {
    await pool.end();
  }
}

async function seedCatalog(prisma: PrismaClient, prefix: string) {
  // createPriceBook resolves catalog keys with trim().toUpperCase() — seed must match.
  const key = `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`.toUpperCase();
  return prisma.billingCatalogProduct.create({
    data: {
      key,
      name: key,
      productRole: BillingProductRole.BASE_PLAN,
    },
  });
}

(LIVE ? describe : describe.skip)('P3 pricebook version counter (PostgreSQL)', () => {
  jest.setTimeout(120_000);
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

  it('initializes counter=1 for new price books and allocates version 1 (COUNTER-NEW-BOOK)', async () => {
    const catalog = await seedCatalog(prisma, 'P3_NEW_BOOK');
    const book = await service.createPriceBook({
      name: 'counter-new-book',
      productKey: catalog.key,
    });
    const counter = await prisma.billingPriceBookVersionCounter.findUnique({
      where: { priceBookId: book.id },
    });
    expect(counter?.nextVersionNumber).toBe(1);
    const draft = await service.createDraftVersion(book.id, { versionLabel: 'first' });
    expect(draft.versionNumber).toBe(1);
    const after = await prisma.billingPriceBookVersionCounter.findUniqueOrThrow({
      where: { priceBookId: book.id },
    });
    expect(after.nextVersionNumber).toBe(2);
  });

  it('allocates strictly increasing version numbers (VERSION-NON-REUSE, RC-10)', async () => {
    const catalog = await seedCatalog(prisma, 'P3_MONO');
    const book = await service.createPriceBook({
      name: 'mono',
      productKey: catalog.key,
    });
    const first = await service.createDraftVersion(book.id, { versionLabel: 'a' });
    const second = await service.createDraftVersion(book.id, { versionLabel: 'b' });
    expect(first.versionNumber).toBe(1);
    expect(second.versionNumber).toBe(2);
    const counter = await prisma.billingPriceBookVersionCounter.findUniqueOrThrow({
      where: { priceBookId: book.id },
    });
    expect(counter.nextVersionNumber).toBe(3);
  });

  it('allocates duplicate drafts via counter', async () => {
    const catalog = await seedCatalog(prisma, 'P3_DUP');
    const book = await service.createPriceBook({
      name: 'dup',
      productKey: catalog.key,
    });
    const source = await service.createDraftVersion(book.id, { versionLabel: 'src' });
    await service.saveDraftVersion(source.id, {
      lockVersion: 0,
      versionLabel: 'src',
      effectiveFrom: null,
      tierMode: BillingTierMode.VOLUME,
      tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 500 }],
    });
    await service.publishVersion(source.id, 'actor');
    const duplicate = await service.duplicatePublishedAsDraft(source.id, 'actor');
    expect(duplicate.versionNumber).toBe(2);
  });

  it('fails closed when counter row is missing (PRICE_VERSION_COUNTER_NOT_INITIALIZED)', async () => {
    const catalog = await seedCatalog(prisma, 'P3_MISSING');
    const book = await prisma.billingPriceBook.create({
      data: {
        name: 'no-counter',
        productKey: catalog.key,
        billingProductId: catalog.id,
        currency: 'EUR',
      },
    });
    const error = await service
      .createDraftVersion(book.id, { versionLabel: 'x' })
      .catch((caught) => caught);
    expect(errorCode(error)).toBe('PRICE_VERSION_COUNTER_NOT_INITIALIZED');
  });

  it('rolls back duplicate allocation when version insert fails (ROLLBACK-DUPLICATE)', async () => {
    const catalog = await seedCatalog(prisma, 'P3_ROLLBACK');
    const book = await service.createPriceBook({
      name: 'rollback',
      productKey: catalog.key,
    });
    const source = await service.createDraftVersion(book.id, { versionLabel: 'src' });
    await service.saveDraftVersion(source.id, {
      lockVersion: 0,
      versionLabel: 'src',
      effectiveFrom: null,
      tierMode: BillingTierMode.VOLUME,
      tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 500 }],
    });
    await service.publishVersion(source.id, 'actor');
    const beforeCounter = await prisma.billingPriceBookVersionCounter.findUniqueOrThrow({
      where: { priceBookId: book.id },
    });
    const beforeVersions = await prisma.billingPriceVersion.count({
      where: { priceBookId: book.id },
    });
    await executePg(`
      CREATE OR REPLACE FUNCTION p3_fail_duplicate_version_insert()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_TABLE_NAME = 'billing_price_versions' AND NEW.status = 'DRAFT' THEN
          RAISE EXCEPTION 'p3 injected duplicate version failure';
        END IF;
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER p3_fail_duplicate_version_insert_trg
      BEFORE INSERT ON billing_price_versions
      FOR EACH ROW EXECUTE FUNCTION p3_fail_duplicate_version_insert();
    `);
    try {
      await expect(service.duplicatePublishedAsDraft(source.id, 'actor')).rejects.toThrow(
        'p3 injected duplicate version failure',
      );
      const afterCounter = await prisma.billingPriceBookVersionCounter.findUniqueOrThrow({
        where: { priceBookId: book.id },
      });
      expect(afterCounter.nextVersionNumber).toBe(beforeCounter.nextVersionNumber);
      expect(await prisma.billingPriceVersion.count({ where: { priceBookId: book.id } })).toBe(
        beforeVersions,
      );
    } finally {
      await executePg(`
        DROP TRIGGER IF EXISTS p3_fail_duplicate_version_insert_trg ON billing_price_versions;
        DROP FUNCTION IF EXISTS p3_fail_duplicate_version_insert();
      `);
    }
  });
});