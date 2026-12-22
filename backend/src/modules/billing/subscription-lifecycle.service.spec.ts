import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingPriceVersionStatus,
  BillingStatus,
  BillingSubscriptionItemStatus,
} from '@prisma/client';
import { SubscriptionStatus } from './domain/billing-domain.types';
import {
  LifecycleCommandRejectCode,
  resolveBillingLifecycleIngressMode,
  SubscriptionLifecycleErrorCode,
} from './domain/subscription-lifecycle';
import { BillingCommandStatus } from '@prisma/client';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { PriceVersionAssignabilityService } from './price-version-assignability.service';
import { buildStripeWebhookLifecycleCommand } from './domain/stripe-webhook-lifecycle';

describe('SubscriptionLifecycleService', () => {
  const orgId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
  const subId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
  const itemId = 'item-base';
  const rentalProductId = 'prod-rental';
  const fleetProductId = 'prod-fleet';
  const priceVersionId = 'ver-active';

  let subscription: any;
  let baseItem: any | null;
  let items: any[];
  let priceVersions: Map<string, any>;
  let auditLogs: any[];
  let publishedEvents: any[];
  const billingCommands = new Map<string, any>();

  const prisma: any = {
    organization: {
      findUnique: jest.fn(async ({ where }: any) =>
        where.id === orgId ? { id: orgId } : null,
      ),
    },
    billingSubscription: {
      findFirst: jest.fn(async () => ({ ...subscription })),
      findUnique: jest.fn(async ({ where }: any) =>
        where.id === subId ? { ...subscription } : null,
      ),
      findUniqueOrThrow: jest.fn(async ({ where }: any) => {
        if (where.id !== subId) throw new Error('not found');
        return { ...subscription };
      }),
      create: jest.fn(async ({ data }: any) => {
        subscription = {
          id: subId,
          organizationId: orgId,
          lockVersion: 0,
          cancelAtPeriodEnd: false,
          trialStartAt: null,
          trialEndAt: null,
          startedAt: null,
          endedAt: null,
          cancelAt: null,
          currentPeriodEnd: new Date('2026-08-01'),
          ...data,
        };
        return subscription;
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        if (where.id !== subId || where.lockVersion !== subscription.lockVersion) {
          return { count: 0 };
        }
        subscription = {
          ...subscription,
          ...data,
          lockVersion: subscription.lockVersion + 1,
        };
        return { count: 1 };
      }),
    },
    billingSubscriptionItem: {
      findFirst: jest.fn(async () => baseItem),
      findMany: jest.fn(async () => items),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `item-${items.length + 1}`, ...data };
        items.push(row);
        if (row.itemRole === 'BASE_PLAN') baseItem = row;
        return row;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        if (baseItem?.id === where.id) {
          baseItem = { ...baseItem, ...data };
        }
        items = items.map((item) => (item.id === where.id ? { ...item, ...data } : item));
        return baseItem;
      }),
    },
    billingCatalogProduct: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.key === 'RENTAL') return { id: rentalProductId, key: 'RENTAL' };
        if (where.key === 'FLEET') return { id: fleetProductId, key: 'FLEET' };
        if (where.id === rentalProductId) return { id: rentalProductId, key: 'RENTAL' };
        return null;
      }),
      findUniqueOrThrow: jest.fn(async ({ where }: any) => {
        if (where.key === 'FLEET') return { id: fleetProductId };
        return { id: rentalProductId };
      }),
    },
    billingPriceVersion: {
      findUnique: jest.fn(async ({ where }: any) => {
        const row = priceVersions.get(where.id);
        if (!row) return null;
        return {
          ...row,
          publishedAt: row.publishedAt ?? null,
          cancelledAt: row.cancelledAt ?? null,
          tiers: row.tiers ?? [],
        };
      }),
    },
    billingAuditLog: {
      findMany: jest.fn(async () => auditLogs),
    },
    billingCommand: {
      findUnique: jest.fn(async ({ where }: any) => {
        const key = `${where.organizationId_idempotencyKey.organizationId}:${where.organizationId_idempotencyKey.idempotencyKey}`;
        return billingCommands.get(key) ?? null;
      }),
      create: jest.fn(async ({ data }: any) => {
        const row = {
          id: `cmd-${billingCommands.size + 1}`,
          ...data,
          resultJson: null,
        };
        billingCommands.set(`${data.organizationId}:${data.idempotencyKey}`, row);
        return row;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        for (const [key, row] of billingCommands.entries()) {
          if (row.id === where.id) {
            const next = { ...row, ...data };
            billingCommands.set(key, next);
            return next;
          }
        }
        throw new Error('command not found');
      }),
    },
    $executeRaw: jest.fn(async () => undefined),
    $transaction: jest.fn(async (fn: any) => fn(prisma)),
  };

  const audit = { log: jest.fn(async (entry: any) => auditLogs.push(entry)) };
  const outbox = {
    enqueue: jest.fn(async (_tx: any, input: any) => ({
      id: `outbox-${publishedEvents.length + 1}`,
      ...input,
      deliveries: [],
    })),
  };
  const quantityLedger = {
    recordSubscriptionActivated: jest.fn(async () => ({ created: true })),
    recordSubscriptionPaused: jest.fn(async () => ({ created: true })),
    recordBasePlanChanged: jest.fn(async () => ({ created: true })),
  };

  let service: SubscriptionLifecycleService;

  const activePriceVersion = {
    id: priceVersionId,
    priceBookId: 'book-1',
    status: BillingPriceVersionStatus.ACTIVE,
    publishedAt: new Date('2026-01-01'),
    cancelledAt: null,
    effectiveFrom: new Date('2026-01-01'),
    effectiveTo: null,
    tiers: [{ unitPriceCents: 990 }],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    auditLogs = [];
    publishedEvents = [];
    billingCommands.clear();
    items = [];
    baseItem = null;
    priceVersions = new Map([[priceVersionId, activePriceVersion]]);
    subscription = {
      id: subId,
      organizationId: orgId,
      status: BillingStatus.TRIALING,
      lockVersion: 0,
      cancelAtPeriodEnd: false,
      trialStartAt: null,
      trialEndAt: null,
      startedAt: null,
      endedAt: null,
      cancelAt: null,
      currentPeriodEnd: new Date('2026-08-01'),
      priceBookId: null,
      priceVersionId: null,
    };

    const priceVersionAssignability = new PriceVersionAssignabilityService(prisma as never);
    const priceAssignment = {
      lockSubscriptionItemRow: jest.fn(),
      lockSubscriptionRow: jest.fn(),
      lockPriceVersionRow: jest.fn(),
      revalidateAssignable: jest.fn(),
      persistItemAndSubscriptionPricePointers: jest.fn(),
      enqueueSubscriptionChanged: jest.fn(),
      enqueuePriceVersionScheduledAuditOnly: jest.fn(),
    };

    const graceState = {
      onPaymentFailureObserved: jest.fn(async () => ({
        applied: false,
        anchorSet: false,
        snapshot: null,
      })),
      onSettlementObserved: jest.fn(async () => ({ applied: false })),
    };

    service = new SubscriptionLifecycleService(
      prisma as never,
      audit as never,
      outbox as never,
      quantityLedger as never,
      priceVersionAssignability,
      priceAssignment as never,
      graceState as never,
    );
  });

  const assignRentalDraft = async () => {
    await service.assignRental({ subscriptionId: subId, actorUserId: 'admin-1' });
  };

  it('creates a draft subscription and assigns rental', async () => {
    const draft = await service.createDraft({ organizationId: orgId, actorUserId: 'admin-1' });
    expect(draft.domainStatus).toBe(SubscriptionStatus.DRAFT);

    await assignRentalDraft();
    expect(baseItem.billingProductId).toBe(rentalProductId);
    expect(baseItem.status).toBe(BillingSubscriptionItemStatus.DRAFT);
  });

  it('activates only with an active price version', async () => {
    await service.createDraft({ organizationId: orgId });
    await assignRentalDraft();

    await expect(
      service.activate({ subscriptionId: subId, priceVersionId: '' }),
    ).rejects.toBeInstanceOf(ConflictException);

    priceVersions.set('ver-archived', {
      ...activePriceVersion,
      id: 'ver-archived',
      status: BillingPriceVersionStatus.ARCHIVED,
    });
    await expect(
      service.activate({ subscriptionId: subId, priceVersionId: 'ver-archived' }),
    ).rejects.toMatchObject({
      response: { code: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_ASSIGNABLE },
    });

    const activated = await service.activate({
      subscriptionId: subId,
      priceVersionId,
      actorUserId: 'admin-1',
    });
    expect(activated.domainStatus).toBe(SubscriptionStatus.ACTIVE);
    expect(quantityLedger.recordSubscriptionActivated).toHaveBeenCalled();
  });

  it('rejects a second active base plan assignment', async () => {
    await service.createDraft({ organizationId: orgId });
    await assignRentalDraft();
    await service.activate({ subscriptionId: subId, priceVersionId });

    await expect(service.assignFleet({ subscriptionId: subId })).rejects.toMatchObject({
      response: { code: SubscriptionLifecycleErrorCode.BASE_PLAN_ALREADY_ACTIVE },
    });
  });

  it('covers allowed and forbidden transitions', async () => {
    await service.createDraft({ organizationId: orgId });
    await assignRentalDraft();

    await service.startTrial({
      subscriptionId: subId,
      priceVersionId,
      trialEndAt: new Date('2026-08-01'),
    });
    expect((await service.getContractHistory(orgId)).items[0].status).toBe('TRIALING');

    await service.activate({ subscriptionId: subId, priceVersionId });
    await service.markPastDue({ subscriptionId: subId });
    let contract = await service.getContractHistory(orgId);
    expect(contract.subscription?.status).toBe(BillingStatus.PAST_DUE);

    await service.reactivate({ subscriptionId: subId });
    await service.pause({ subscriptionId: subId });
    expect(baseItem.status).toBe(BillingSubscriptionItemStatus.PAUSED);

    await service.reactivate({ subscriptionId: subId });
    await service.scheduleCancelAtPeriodEnd({ subscriptionId: subId });
    expect(subscription.cancelAtPeriodEnd).toBe(true);

    await service.revokeCancellation({ subscriptionId: subId });
    expect(subscription.cancelAtPeriodEnd).toBe(false);

    await service.scheduleCancelAtPeriodEnd({ subscriptionId: subId });
    await service.cancelImmediately({
      subscriptionId: subId,
      allowImmediateCancel: true,
    });
    contract = await service.getContractHistory(orgId);
    expect(contract.subscription?.status).toBe(BillingStatus.CANCELLED);

    await expect(service.reactivate({ subscriptionId: subId })).rejects.toThrow(
      ConflictException,
    );
  });

  it('rejects immediate cancel without permission', async () => {
    await service.createDraft({ organizationId: orgId });
    await assignRentalDraft();
    await service.activate({ subscriptionId: subId, priceVersionId });

    await expect(service.cancelImmediately({ subscriptionId: subId })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('fails optimistic lock on parallel updates', async () => {
    await service.createDraft({ organizationId: orgId });
    await assignRentalDraft();
    await service.activate({ subscriptionId: subId, priceVersionId });

    await expect(
      service.pause({ subscriptionId: subId, lockVersion: 0 }),
    ).rejects.toMatchObject({
      response: { code: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED },
    });
  });

  it('returns historical contract items and audit entries', async () => {
    await service.createDraft({ organizationId: orgId, actorUserId: 'admin-1' });
    await assignRentalDraft();
    await service.activate({ subscriptionId: subId, priceVersionId, actorUserId: 'admin-1' });

    const history = await service.getContractHistory(orgId);
    expect(history.items.length).toBeGreaterThan(0);
    expect(history.auditEntries.length).toBeGreaterThan(0);
    expect(outbox.enqueue).toHaveBeenCalled();
  });

  it('rejects unknown subscriptions', async () => {
    await expect(
      service.activate({ subscriptionId: 'missing', priceVersionId }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('CBE lifecycle command ingress (SUB-P2-PR-002)', () => {
    const baseCommand = () => ({
      schemaVersion: 'cbe.lifecycle-command.v1' as const,
      commandName: 'MarkPastDue' as const,
      idempotencyKey: 'idem-lifecycle-mark-past-due-01',
      correlationId: 'corr-lifecycle-0001',
      organizationId: orgId,
      billingSubscriptionId: subId,
      eventOrigin: 'LIFECYCLE' as const,
      requestedAt: '2026-12-20T10:00:00.000Z',
    });

    const withIngressEnv = (enabled: boolean, shadow = false) => {
      if (enabled) {
        process.env.BILLING_LIFECYCLE_INGRESS_ENABLED = 'true';
        delete process.env.BILLING_LIFECYCLE_INGRESS_SHADOW;
      } else if (shadow) {
        delete process.env.BILLING_LIFECYCLE_INGRESS_ENABLED;
        process.env.BILLING_LIFECYCLE_INGRESS_SHADOW = 'true';
      } else {
        delete process.env.BILLING_LIFECYCLE_INGRESS_ENABLED;
        delete process.env.BILLING_LIFECYCLE_INGRESS_SHADOW;
      }
    };

    afterEach(() => {
      withIngressEnv(false);
    });

    it('resolves ingress mode from feature flags', () => {
      withIngressEnv(false);
      expect(resolveBillingLifecycleIngressMode()).toBe('disabled');
      withIngressEnv(false, true);
      expect(resolveBillingLifecycleIngressMode()).toBe('shadow');
      withIngressEnv(true);
      expect(resolveBillingLifecycleIngressMode()).toBe('active');
    });

    it('returns INGRESS_DISABLED when writes are gated off', async () => {
      withIngressEnv(false);
      const result = await service.ingestLifecycleCommand(baseCommand());
      expect(result.status).toBe('REJECTED');
      expect(result.rejectCode).toBe(LifecycleCommandRejectCode.INGRESS_DISABLED);
    });

    it('returns DUPLICATE for duplicate idempotencyKey (CAT-02)', async () => {
      withIngressEnv(true);
      await service.createDraft({ organizationId: orgId });
      await assignRentalDraft();
      await service.activate({ subscriptionId: subId, priceVersionId });

      const first = await service.ingestLifecycleCommand(baseCommand());
      expect(first.status).toBe('ACCEPTED');

      const second = await service.ingestLifecycleCommand({
        ...baseCommand(),
        correlationId: 'corr-lifecycle-0002',
      });
      expect(second.status).toBe('DUPLICATE');
    });

    it('returns DUPLICATE for duplicate WEBHOOK lifecycle command (SUB-P2-PR-005 / CAT-02)', async () => {
      withIngressEnv(true);
      await service.createDraft({ organizationId: orgId });
      await assignRentalDraft();
      await service.activate({ subscriptionId: subId, priceVersionId });

      const webhookCommand = buildStripeWebhookLifecycleCommand({
        organizationId: orgId,
        billingSubscriptionId: subId,
        stripeSubscription: {
          id: 'sub_stripe_cat02',
          customer: 'cus_1',
          status: 'active',
          cancel_at_period_end: false,
        } as never,
        stripeEvent: {
          id: 'evt_sf1_cat02_dup',
          type: 'customer.subscription.updated',
          created: 1_700_000_300,
        } as never,
      });

      const first = await service.ingestLifecycleCommand(webhookCommand);
      expect(first.status).toBe('ACCEPTED');

      const second = await service.ingestLifecycleCommand({
        ...webhookCommand,
        correlationId: 'evt_sf1_cat02_dup-replay',
      });
      expect(second.status).toBe('DUPLICATE');
    });

    it('rejects cross-tenant command', async () => {
      withIngressEnv(true);
      const result = await service.ingestLifecycleCommand({
        ...baseCommand(),
        organizationId: 'b2c3d4e5-f6a7-4890-b123-456789abcdef',
      });
      expect(result.status).toBe('REJECTED');
      expect(result.rejectCode).toBe(LifecycleCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION);
    });

    it('rejects stale commands when payload lockVersion lags subscription', async () => {
      withIngressEnv(true);
      await service.createDraft({ organizationId: orgId });
      subscription.lockVersion = 3;

      const result = await service.ingestLifecycleCommand({
        ...baseCommand(),
        payload: { lockVersion: 1 },
      });
      expect(result.status).toBe('REJECTED');
      expect(result.rejectCode).toBe(LifecycleCommandRejectCode.STALE_COMMAND);
      expect(result.lockVersion).toBe(3);
    });

    it('DEFERRED in shadow mode without mutating subscription status', async () => {
      withIngressEnv(false, true);
      await service.createDraft({ organizationId: orgId });
      await assignRentalDraft();
      await service.activate({ subscriptionId: subId, priceVersionId });
      const statusBefore = subscription.status;

      const result = await service.ingestLifecycleCommand(baseCommand());
      expect(result.status).toBe('DEFERRED');
      expect(subscription.status).toBe(statusBefore);

      const stored = [...billingCommands.values()].find(
        (row) => row.status === BillingCommandStatus.COMPLETED,
      );
      expect(stored?.resultJson?.status).toBe('DEFERRED');
    });
  });
});
