/**
 * P4-PR2: transactional assignment outbox (F03, S-6).
 */
import {
  BillingCommandStatus,
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingStatus,
  BillingSubscriptionItemRole,
  BillingSubscriptionItemStatus,
  BillingTierMode,
  BusinessType,
  PrismaClient,
} from '@prisma/client';
import { BillingAuditService } from './billing-audit.service';
import { BillingDomainEventOutboxService } from './billing-domain-event-outbox.service';
import { PriceVersionAssignabilityService } from './price-version-assignability.service';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { PricebookService } from './pricebook.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { SubscriptionPriceAssignmentService } from './subscription-price-assignment.service';
import { SubscriptionScheduledPriceAssignmentExecutorService } from './subscription-scheduled-price-assignment.executor.service';
import { BillingDomainEventType } from './domain/billing-domain.events';
import { BillingCommandType } from './domain/billing-command';
import { BILLING_OUTBOX_PRIMARY_CONSUMER_ID } from './domain/billing-outbox';
import { buildSubscriptionPriceAssignmentOutboxIdempotencyKey } from './domain/subscription-price-assignment';
import { SubscriptionLifecycleErrorCode } from './domain/subscription-lifecycle';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';
import { syncPriceBookVersionCounterForTest } from './testing/pricebook-version-counter-test.util';

const OPT_IN = 'PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

async function seedOrg(prisma: PrismaClient) {
  return prisma.organization.create({
    data: {
      companyName: `P4 ORG ${Date.now()}`,
      businessType: BusinessType.RENTAL,
    },
  });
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
  });
  await syncPriceBookVersionCounterForTest(prisma, bookId);
  return version;
}

(LIVE ? describe : describe.skip)('P4 assignment outbox (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  const prisma = new PrismaClient();
  let authority: PricebookMutationAuthorityService;
  let pricebook: PricebookService;
  let lifecycle: SubscriptionLifecycleService;
  let executor: SubscriptionScheduledPriceAssignmentExecutorService;

  beforeAll(() => {
    assertPricebookPublishDisposablePostgres(OPT_IN);
    authority = new PricebookMutationAuthorityService();
    pricebook = new PricebookService(prisma as never, authority);
    const audit = new BillingAuditService(prisma as never);
    const outbox = new BillingDomainEventOutboxService();
    const assignability = new PriceVersionAssignabilityService(prisma as never);
    const priceAssignment = new SubscriptionPriceAssignmentService(assignability, outbox);
    const quantityLedger = {
      recordBasePlanChanged: jest.fn(),
      recordSubscriptionActivated: jest.fn(),
    };
    const graceState = {
      onPaymentFailureObserved: jest.fn(async () => ({
        applied: false,
        anchorSet: false,
        snapshot: null,
      })),
      onSettlementObserved: jest.fn(async () => ({ applied: false })),
    };
    lifecycle = new SubscriptionLifecycleService(
      prisma as never,
      audit,
      outbox,
      quantityLedger as never,
      assignability,
      priceAssignment,
      graceState as never,
    );
    executor = new SubscriptionScheduledPriceAssignmentExecutorService(
      prisma as never,
      priceAssignment,
      audit,
    );
  });

  afterAll(async () => {
    await authority.onModuleDestroy();
    await prisma.$disconnect();
  });

  it('F03: immediate assignment persists item pointer and SUBSCRIPTION_CHANGED outbox atomically', async () => {
    const { book, catalog } = await seedBook(prisma, 'P4_F03');
    const v1Draft = await seedDraft(prisma, book.id, 1);
    const v1 = await pricebook.publishVersion(v1Draft.id, 'actor', new Date(Date.now() - 120_000));
    const v2Draft = await seedDraft(prisma, book.id, 2);
    const v2 = await pricebook.publishVersion(v2Draft.id, 'actor', new Date());

    const org = await seedOrg(prisma);
    const subscription = await prisma.billingSubscription.create({
      data: {
        organizationId: org.id,
        status: BillingStatus.ACTIVE,
        priceBookId: book.id,
        priceVersionId: v1.id,
      },
    });
    const baseItem = await prisma.billingSubscriptionItem.create({
      data: {
        subscriptionId: subscription.id,
        organizationId: org.id,
        billingProductId: catalog.id,
        itemRole: BillingSubscriptionItemRole.BASE_PLAN,
        priceBookId: book.id,
        priceVersionId: v1.id,
        quantity: 1,
        validFrom: new Date(Date.now() - 60_000),
        status: BillingSubscriptionItemStatus.ACTIVE,
      },
    });

    const assignAt = new Date();
    await prisma.$transaction(
      async (tx) => {
        const assignability = new PriceVersionAssignabilityService(prisma as never);
        const outbox = new BillingDomainEventOutboxService();
        const assignment = new SubscriptionPriceAssignmentService(assignability, outbox);
        await assignment.revalidateAssignable(tx, v2.id, { priceBookId: book.id, assignAt });
        const { subscriptionRevision } = await assignment.persistItemAndSubscriptionPricePointers(tx, {
          subscriptionId: subscription.id,
          subscriptionItemId: baseItem.id,
          targetPriceVersionId: v2.id,
          priceBookId: book.id,
        });
        await assignment.enqueueSubscriptionChanged(tx, {
          organizationId: org.id,
          subscriptionId: subscription.id,
          subscriptionItemId: baseItem.id,
          targetPriceVersionId: v2.id,
          priceBookId: book.id,
          assignAt,
          subscriptionRevision,
        });
      },
      { isolationLevel: 'Serializable' },
    );

    const itemAfter = await prisma.billingSubscriptionItem.findUniqueOrThrow({
      where: { id: baseItem.id },
    });
    expect(itemAfter.priceVersionId).toBe(v2.id);

    const idempotencyKey = buildSubscriptionPriceAssignmentOutboxIdempotencyKey({
      subscriptionId: subscription.id,
      subscriptionItemId: baseItem.id,
      targetPriceVersionId: v2.id,
      assignAt,
    });
    const outboxRow = await prisma.billingDomainEventOutbox.findUniqueOrThrow({
      where: { idempotencyKey },
      include: { deliveries: true },
    });
    expect(outboxRow.eventType).toBe(BillingDomainEventType.SUBSCRIPTION_CHANGED);
    expect(
      outboxRow.deliveries.some((d) => d.consumerId === BILLING_OUTBOX_PRIMARY_CONSUMER_ID),
    ).toBe(true);
  });

  it('S-6: stale scheduled execution marks command FAILED and skips Stripe-primary outbox', async () => {
    const { book, catalog } = await seedBook(prisma, 'P4_S6');
    const v1Draft = await seedDraft(prisma, book.id, 1);
    const v1 = await pricebook.publishVersion(v1Draft.id, 'actor', new Date(Date.now() - 120_000));
    const staleTargetDraft = await seedDraft(prisma, book.id, 2);

    const org = await seedOrg(prisma);
    const effectiveAt = new Date(Date.now() - 1_000);
    const subscription = await prisma.billingSubscription.create({
      data: {
        organizationId: org.id,
        status: BillingStatus.ACTIVE,
        priceBookId: book.id,
        priceVersionId: v1.id,
        lockVersion: 0,
      },
    });
    const activeItem = await prisma.billingSubscriptionItem.create({
      data: {
        subscriptionId: subscription.id,
        organizationId: org.id,
        billingProductId: catalog.id,
        itemRole: BillingSubscriptionItemRole.BASE_PLAN,
        priceBookId: book.id,
        priceVersionId: v1.id,
        quantity: 1,
        validFrom: new Date(Date.now() - 120_000),
        status: BillingSubscriptionItemStatus.ACTIVE,
      },
    });
    const replacementItem = await prisma.billingSubscriptionItem.create({
      data: {
        subscriptionId: subscription.id,
        organizationId: org.id,
        billingProductId: catalog.id,
        itemRole: BillingSubscriptionItemRole.BASE_PLAN,
        priceBookId: book.id,
        priceVersionId: staleTargetDraft.id,
        quantity: 1,
        validFrom: effectiveAt,
        status: BillingSubscriptionItemStatus.DRAFT,
      },
    });

    const executionPayload =
      SubscriptionScheduledPriceAssignmentExecutorService.buildExecutionCommandPayload({
        subscriptionId: subscription.id,
        subscriptionItemId: replacementItem.id,
        priceVersionId: staleTargetDraft.id,
        effectiveAt: effectiveAt.toISOString(),
        previousItemId: activeItem.id,
      });

    const executionCommand = await prisma.billingCommand.create({
      data: {
        organizationId: org.id,
        commandType: BillingCommandType.MASTER_SUBSCRIPTION_EXECUTE_SCHEDULED_PRICE_VERSION,
        idempotencyKey: `scheduled-price-version-exec:${replacementItem.id}`,
        requestHash: SubscriptionScheduledPriceAssignmentExecutorService.executionRequestHash(
          executionPayload,
        ),
        requestPayload: executionPayload as never,
        status: BillingCommandStatus.PROCESSING,
        aggregateId: subscription.id,
        actorUserId: 'actor',
      },
    });

    await executor.executeScheduledCommand(executionCommand.id);

    const commandAfter = await prisma.billingCommand.findUniqueOrThrow({
      where: { id: executionCommand.id },
    });
    expect(commandAfter.status).toBe(BillingCommandStatus.FAILED);
    expect(commandAfter.errorCode).toBe(SubscriptionLifecycleErrorCode.SCHEDULED_ASSIGNMENT_STALE);

    const changedEvents = await prisma.billingDomainEventOutbox.findMany({
      where: {
        organizationId: org.id,
        eventType: BillingDomainEventType.SUBSCRIPTION_CHANGED,
      },
      include: { deliveries: true },
    });
    const stripeDeliveries = changedEvents.flatMap((row) =>
      row.deliveries.filter((d) => d.consumerId === BILLING_OUTBOX_PRIMARY_CONSUMER_ID),
    );
    expect(stripeDeliveries.length).toBe(0);
  });
});