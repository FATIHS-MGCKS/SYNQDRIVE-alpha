/**
 * P2 Seal-A — R01–R06 additive PostgreSQL certification (disposable DB only).
 */
import { HttpException, HttpStatus } from '@nestjs/common';
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  BusinessType,
  PrismaClient,
} from '@prisma/client';
import { Pool } from 'pg';
import { interceptPoolConnectQueries } from './testing/pricebook-pool-query-mock';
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

async function seedBook(prisma: PrismaClient, prefix: string, catalogStatus: 'ACTIVE' | 'INACTIVE' = 'ACTIVE') {
  const key = `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const catalog = await prisma.billingCatalogProduct.create({
    data: {
      key,
      name: key,
      productRole: BillingProductRole.BASE_PLAN,
      status: catalogStatus,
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

(LIVE ? describe : describe.skip)('P2 Seal-A hardening (postgres)', () => {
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

  describe('R01 deadline and connection safety', () => {
    it('returns PRICEBOOK_MUTATION_OUTCOME_UNKNOWN when COMMIT cannot be confirmed', async () => {
      const { book } = await seedBook(prisma, 'SEAL_R01_COMMIT');
      const draft = await seedDraft(prisma, book.id);
      let sawCommit = false;
      const spy = interceptPoolConnectQueries(({ sql, args, originalQuery }) => {
        if (sql.trim() === 'COMMIT') {
          sawCommit = true;
          throw new Error('connection terminated unexpectedly');
        }
        return originalQuery(...(args as Parameters<typeof originalQuery>));
      });
      try {
        const caught = await authority
          .saveDraftVersion(
            draft.id,
            {
              lockVersion: 0,
              versionLabel: 'v1-seal',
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

  describe('R02 strict payload-v2 validation', () => {
    const baseValid = () => ({
      id: `evt-${Date.now()}`,
      aggregateId: '00000000-0000-4000-8000-000000000101',
      idempotencyKey: `price-version-publish:00000000-0000-4000-8000-000000000101:2026-01-01T00:00:00.000Z`,
      payload: {
        payloadVersion: 2,
        priceVersionId: '00000000-0000-4000-8000-000000000101',
        priceBookId: '00000000-0000-4000-8000-000000000202',
        transitionAt: '2026-01-01T00:00:00.000Z',
        publishedAt: '2026-01-01T00:00:00.000Z',
        idempotencyKey:
          'price-version-publish:00000000-0000-4000-8000-000000000101:2026-01-01T00:00:00.000Z',
        externalTarget: { kind: 'NONE', reason: 'STRIPE_TARGET_UNVERIFIED' },
      },
    });

    async function expectPayloadInsertRejects(overrides: {
      id?: string;
      aggregateId?: string;
      idempotencyKey?: string;
      payload?: unknown;
    }) {
      const fixture = { ...baseValid(), ...overrides };
      const payload = overrides.payload ?? fixture.payload;
      await expect(
        prisma.$executeRawUnsafe(
          `INSERT INTO billing_domain_event_outbox (
             id, event_type, aggregate_type, aggregate_id, payload_version, payload,
             occurred_at, status, retry_count, idempotency_key, created_at
           ) VALUES (
             $1, 'billing.price_version.published', 'BillingPriceVersion', $2, 2, $3::jsonb,
             now(), 'PENDING', 0, $4, now()
           )`,
          fixture.id,
          fixture.aggregateId,
          JSON.stringify(payload),
          fixture.idempotencyKey,
        ),
      ).rejects.toThrow();
    }

    it.each([
      ['missing priceVersionId', { payload: { ...baseValid().payload, priceVersionId: undefined } }],
      ['json null priceVersionId', { payload: { ...baseValid().payload, priceVersionId: null } }],
      ['wrong payloadVersion type', { payload: { ...baseValid().payload, payloadVersion: '2' } }],
      [
        'NONE target with contradictory Stripe mode',
        {
          payload: {
            ...baseValid().payload,
            externalTarget: { kind: 'NONE', reason: 'STRIPE_NOT_CONFIGURED', mode: 'TEST' },
          },
        },
      ],
      [
        'STRIPE target without accountId',
        {
          payload: {
            ...baseValid().payload,
            externalTarget: { kind: 'STRIPE', mode: 'TEST' },
          },
        },
      ],
      ['mismatched idempotency key', { idempotencyKey: 'different-key' }],
      ['unsupported payload column version', { payload: baseValid().payload, idempotencyKey: baseValid().idempotencyKey }],
    ])('rejects payload-v2 violation: %s', async (_label, overrides) => {
      if (_label === 'unsupported payload column version') {
        await expect(
          prisma.$executeRawUnsafe(
            `INSERT INTO billing_domain_event_outbox (
               id, event_type, aggregate_type, aggregate_id, payload_version, payload,
               occurred_at, status, retry_count, idempotency_key, created_at
             ) VALUES (
               $1, 'billing.price_version.published', 'BillingPriceVersion', $2, 1, $3::jsonb,
               now(), 'PENDING', 0, $4, now()
             )`,
            `bad-version-${Date.now()}`,
            baseValid().aggregateId,
            JSON.stringify(baseValid().payload),
            baseValid().idempotencyKey,
          ),
        ).rejects.toThrow();
        return;
      }
      const payload = (overrides as { payload?: Record<string, unknown> }).payload;
      if (payload && payload.priceVersionId === undefined) {
        const clone = { ...payload } as Record<string, unknown>;
        delete clone.priceVersionId;
        await expectPayloadInsertRejects({ payload: clone });
        return;
      }
      await expectPayloadInsertRejects(overrides as Parameters<typeof expectPayloadInsertRejects>[0]);
    });

    it('accepts distinguishable valid NONE and STRIPE payload targets', async () => {
      for (const [label, externalTarget] of [
        ['NONE', { kind: 'NONE', reason: 'STRIPE_CONSUMER_DISABLED' }],
        ['STRIPE', { kind: 'STRIPE', mode: 'TEST', accountId: 'acct_seal_fixture' }],
      ] as const) {
        const id = `valid-${label}-${Date.now()}`;
        const aggregateId = '00000000-0000-4000-8000-000000000303';
        const idempotencyKey = `price-version-publish:${aggregateId}:2026-02-01T00:00:00.000Z:${label}`;
        await prisma.$executeRawUnsafe(
          `INSERT INTO billing_domain_event_outbox (
             id, event_type, aggregate_type, aggregate_id, payload_version, payload,
             occurred_at, status, retry_count, idempotency_key, created_at
           ) VALUES (
             $1, 'billing.price_version.published', 'BillingPriceVersion', $2, 2, $3::jsonb,
             now(), 'PENDING', 0, $4, now()
           )`,
          id,
          aggregateId,
          JSON.stringify({
            payloadVersion: 2,
            priceVersionId: aggregateId,
            priceBookId: '00000000-0000-4000-8000-000000000404',
            transitionAt: '2026-02-01T00:00:00.000Z',
            publishedAt: '2026-02-01T00:00:00.000Z',
            idempotencyKey,
            externalTarget,
          }),
          idempotencyKey,
        );
      }
    });
  });

  describe('R03 database integrity negatives', () => {
    it('rejects direct published_at assignment outside the authoritative publish path', async () => {
      const { book } = await seedBook(prisma, 'SEAL_R03_DIRECT');
      const draft = await seedDraft(prisma, book.id);
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_price_versions SET published_at = now() WHERE id = $1::uuid`,
          draft.id,
        ),
      ).rejects.toThrow();
    });

    it('rejects commercial mutation of an ever-published version', async () => {
      const { book } = await seedBook(prisma, 'SEAL_R03_IMMUTABLE');
      const draft = await seedDraft(prisma, book.id);
      await authority.publishVersion(draft.id, { actorUserId: 'actor' });
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_price_versions SET version_label = 'tampered' WHERE id = $1::uuid`,
          draft.id,
        ),
      ).rejects.toThrow();
    });
  });

  describe('R04 archive and tier reference admission', () => {
    it('blocks draft tier replacement when a tier id is commercially referenced', async () => {
      const { book } = await seedBook(prisma, 'SEAL_R04_TIER');
      const draft = await seedDraft(prisma, book.id);
      const tierId = draft.tiers[0]!.id;
      const org = await prisma.organization.create({
        data: { companyName: 'Seal Org', businessType: BusinessType.RENTAL },
      });
      const subscription = await prisma.billingSubscription.create({
        data: {
          organizationId: org.id,
          priceBookId: book.id,
          priceVersionId: draft.id,
        },
      });
      await prisma.billingSubscriptionItem.create({
        data: {
          subscriptionId: subscription.id,
          organizationId: org.id,
          priceBookId: book.id,
          priceVersionId: draft.id,
          priceTierId: tierId,
          billingProductId: (await prisma.billingCatalogProduct.findFirstOrThrow()).id,
          itemRole: 'BASE_PLAN',
          validFrom: new Date(),
        },
      });
      await expect(
        authority.saveDraftVersion(
          draft.id,
          {
            lockVersion: 0,
            versionLabel: 'v1',
            effectiveFrom: null,
            tierMode: BillingTierMode.VOLUME,
            tiers: [{ minVehicles: 1, unitPriceCents: 2000, sortOrder: 0 }],
          },
          'actor',
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'TIER_IDENTITY_REFERENCED' }),
      });
    });
  });

  describe('R05 command admission', () => {
    it('rejects createDraft when the catalog product is not ACTIVE', async () => {
      const { book } = await seedBook(prisma, 'SEAL_R05_CATALOG', 'INACTIVE');
      await expect(authority.createDraftVersion(book.id, { versionLabel: 'v2' })).rejects.toMatchObject(
        {
          response: expect.objectContaining({ code: 'CATALOG_PRODUCT_NOT_ACTIVE' }),
        },
      );
    });
  });

  describe('R06 outbox immutability and consumer isolation', () => {
    it('rejects mutating an existing payload-v2 publish fact', async () => {
      const { book } = await seedBook(prisma, 'SEAL_R06_OUTBOX');
      const draft = await seedDraft(prisma, book.id);
      await authority.publishVersion(draft.id, { actorUserId: 'actor' });
      const event = await prisma.billingDomainEventOutbox.findFirstOrThrow({
        where: { aggregateId: draft.id, eventType: 'billing.price_version.published' },
      });
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_domain_event_outbox
           SET payload = jsonb_set(payload, '{externalTarget,kind}', '"STRIPE"', true)
           WHERE id = $1::uuid`,
          event.id,
        ),
      ).rejects.toThrow();
      expect(
        await prisma.billingDomainEventOutboxDelivery.count({
          where: { outboxEventId: event.id },
        }),
      ).toBe(0);
    });
  });
});