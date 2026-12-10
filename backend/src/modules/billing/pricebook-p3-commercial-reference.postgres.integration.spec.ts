/**
 * P3-PR2: RESTRICT FKs, normalized durable guard references, delete guards (disposable PostgreSQL).
 */
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  BillingUsageCalculationStatus,
  BillingUsageSnapshotBasis,
  BusinessType,
  PrismaClient,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { PricebookService } from './pricebook.service';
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
  return { book, catalog };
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

async function seedOrg(prisma: PrismaClient) {
  return prisma.organization.create({
    data: { companyName: `P3 Ref Org ${Date.now()}`, businessType: BusinessType.RENTAL },
  });
}

(LIVE ? describe : describe.skip)('P3 commercial reference integrity (PostgreSQL)', () => {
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

  it('REF-SUB blocks direct SQL delete of a referenced price version', async () => {
    const { book } = await seedBook(prisma, 'P3_REF_SUB');
    const draft = await seedDraft(prisma, book.id);
    const org = await seedOrg(prisma);
    await prisma.billingSubscription.create({
      data: {
        organizationId: org.id,
        priceBookId: book.id,
        priceVersionId: draft.id,
      },
    });
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow();
  });

  it('REF-ITEM-V and REF-ITEM-T block version and tier delete', async () => {
    const { book, catalog } = await seedBook(prisma, 'P3_REF_ITEM');
    const draft = await seedDraft(prisma, book.id);
    const tierId = draft.tiers[0]!.id;
    const org = await seedOrg(prisma);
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
        billingProductId: catalog.id,
        itemRole: 'BASE_PLAN',
        validFrom: new Date(),
      },
    });
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow();
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_tiers WHERE id = $1', tierId),
    ).rejects.toThrow();
  });

  it('REF-USAGE-V and REF-USAGE-T block version and tier delete', async () => {
    const { book } = await seedBook(prisma, 'P3_REF_USAGE');
    const draft = await seedDraft(prisma, book.id);
    const tierId = draft.tiers[0]!.id;
    const org = await seedOrg(prisma);
    await prisma.billingUsageSnapshot.create({
      data: {
        organizationId: org.id,
        periodStart: new Date('2026-01-01T00:00:00.000Z'),
        periodEnd: new Date('2026-02-01T00:00:00.000Z'),
        connectedVehicleCount: 1,
        billableVehicleCount: 1,
        billableVehicleIds: [],
        priceBookId: book.id,
        priceVersionId: draft.id,
        priceTierId: tierId,
        calculationStatus: BillingUsageCalculationStatus.OK,
        calculationBasis: BillingUsageSnapshotBasis.BILLABLE_VEHICLES,
        currency: 'EUR',
      },
    });
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow();
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_tiers WHERE id = $1', tierId),
    ).rejects.toThrow();
  });

  it('REF-OVERRIDE blocks version delete', async () => {
    const { book } = await seedBook(prisma, 'P3_REF_OVERRIDE');
    const draft = await seedDraft(prisma, book.id);
    const org = await seedOrg(prisma);
    await prisma.billingOrganizationPriceOverride.create({
      data: {
        organizationId: org.id,
        priceBookId: book.id,
        priceVersionId: draft.id,
        validFrom: new Date(),
      },
    });
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow();
  });

  it('REF-MAPPING blocks version delete', async () => {
    const { book, catalog } = await seedBook(prisma, 'P3_REF_MAP');
    const draft = await seedDraft(prisma, book.id);
    const mappingId = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO billing_stripe_catalog_mappings (
         id, billing_product_id, price_version_id, price_book_id, stripe_mode, stripe_account_id,
         stripe_product_id, stripe_price_id, currency, billing_interval, updated_at
       ) VALUES ($1,$2,$3,$4,'TEST'::"BillingStripeMode",'UNVERIFIED',$5,$6,'EUR','MONTHLY'::"BillingInterval",now())`,
      mappingId,
      catalog.id,
      draft.id,
      book.id,
      `prod_${mappingId.slice(0, 8)}`,
      `price_${mappingId.slice(0, 8)}`,
    );
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow();
  });

  it('REF-OUTBOX-PARENT: publish inserts guard reference and blocks draft delete while unresolved', async () => {
    const { book } = await seedBook(prisma, 'P3_REF_OUTBOX');
    const draft = await seedDraft(prisma, book.id);
    await service.publishVersion(draft.id, 'actor', new Date(Date.now() - 60_000));
    const guardCount = await prisma.billingPriceVersionGuardReference.count({
      where: { priceVersionId: draft.id, sourceKind: 'OUTBOX_PARENT' },
    });
    expect(guardCount).toBe(1);
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow();
  });

  it('REF-OUTBOX-PARENT releases guard when outbox reaches PUBLISHED', async () => {
    const { book } = await seedBook(prisma, 'P3_REF_OUTBOX_REL');
    const draft = await seedDraft(prisma, book.id);
    await service.publishVersion(draft.id, 'actor', new Date(Date.now() - 60_000));
    const event = await prisma.billingDomainEventOutbox.findFirstOrThrow({
      where: { aggregateId: draft.id, eventType: 'billing.price_version.published' },
    });
    await prisma.$executeRawUnsafe(
      `UPDATE billing_domain_event_outbox SET status = 'PUBLISHED'::"BillingDomainEventOutboxStatus" WHERE id = $1`,
      event.id,
    );
    expect(
      await prisma.billingPriceVersionGuardReference.count({
        where: { outboxEventId: event.id },
      }),
    ).toBe(0);
  });

  it('REF-COMMAND guard blocks version delete until command completes', async () => {
    const { book } = await seedBook(prisma, 'P3_REF_CMD');
    const draft = await seedDraft(prisma, book.id);
    const org = await seedOrg(prisma);
    const commandId = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO billing_commands (
         id, organization_id, command_type, idempotency_key, request_hash, request_payload, status, created_at
       ) VALUES ($1,$2,'master_subscription.select_price_version',$3,$4,$5::jsonb,'PENDING'::"BillingCommandStatus",now())`,
      commandId,
      org.id,
      `p3-cmd-${commandId}`,
      'hash',
      JSON.stringify({ priceVersionId: draft.id }),
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO billing_price_version_guard_references (
         id, price_version_id, source_kind, command_id, created_at
       ) VALUES ($1,$2,'COMMAND'::"BillingPriceVersionGuardReferenceKind",$3,now())`,
      randomUUID(),
      draft.id,
      commandId,
    );
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow();
    await prisma.$executeRawUnsafe(
      `UPDATE billing_commands SET status = 'COMPLETED'::"BillingCommandStatus" WHERE id = $1`,
      commandId,
    );
    expect(
      await prisma.billingPriceVersionGuardReference.count({ where: { commandId } }),
    ).toBe(0);
    await prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id);
  });

  it('REF-OUTBOX-DELIVERY guard blocks version delete until delivery is terminal', async () => {
    const { book } = await seedBook(prisma, 'P3_REF_DEL');
    const draft = await seedDraft(prisma, book.id);
    const outboxId = randomUUID();
    const deliveryId = randomUUID();
    const publishedAt = new Date().toISOString();
    const idempotencyKey = `p3-del-${deliveryId}`;
    const payload = JSON.stringify({
      payloadVersion: 2,
      priceVersionId: draft.id,
      priceBookId: book.id,
      transitionAt: publishedAt,
      publishedAt,
      idempotencyKey,
      externalTarget: { kind: 'NONE', reason: 'STRIPE_NOT_CONFIGURED' },
    });
    await prisma.$executeRawUnsafe(
      `INSERT INTO billing_domain_event_outbox (
         id, event_type, aggregate_type, aggregate_id, payload_version, payload,
         occurred_at, status, retry_count, idempotency_key, created_at
       ) VALUES ($1,'billing.price_version.published','BillingPriceVersion',$2,2,$4::jsonb,
                 $5::timestamp,'PENDING'::"BillingDomainEventOutboxStatus",0,$3,now())`,
      outboxId,
      draft.id,
      idempotencyKey,
      payload,
      publishedAt,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO billing_domain_event_outbox_deliveries (
         id, outbox_event_id, consumer_id, status, retry_count, created_at, updated_at
       ) VALUES ($1,$2,'billing.primary','PENDING'::"BillingDomainEventOutboxDeliveryStatus",0,now(),now())`,
      deliveryId,
      outboxId,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO billing_price_version_guard_references (
         id, price_version_id, source_kind, outbox_delivery_id, created_at
       ) VALUES ($1,$2,'OUTBOX_DELIVERY'::"BillingPriceVersionGuardReferenceKind",$3,now())`,
      randomUUID(),
      draft.id,
      deliveryId,
    );
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow();
    await prisma.$executeRawUnsafe(
      `UPDATE billing_domain_event_outbox_deliveries
       SET status = 'DELIVERED'::"BillingDomainEventOutboxDeliveryStatus" WHERE id = $1`,
      deliveryId,
    );
    expect(
      await prisma.billingPriceVersionGuardReference.count({ where: { outboxDeliveryId: deliveryId } }),
    ).toBe(0);
  });

  it('draft delete guard rejects archived unpublished versions (CONC-PUBLISH-DELETE partial)', async () => {
    const { book } = await seedBook(prisma, 'P3_DRAFT_GUARD');
    const draft = await seedDraft(prisma, book.id);
    await authority.archiveDraftVersion(draft.id, 'actor');
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', draft.id),
    ).rejects.toThrow(/DRAFT|23506/);
  });
});