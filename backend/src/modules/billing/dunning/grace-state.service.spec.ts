import { BillingDunningPhase } from '@prisma/client';
import { GraceStateService } from './grace-state.service';

describe('GraceStateService (OPD-01)', () => {
  const orgId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
  const subId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

  let dunningStates: Map<string, any>;
  let reminderClaims: Map<string, any>;
  let prisma: any;
  let service: GraceStateService;

  beforeEach(() => {
    dunningStates = new Map();
    reminderClaims = new Map();

    prisma = {
      billingSubscriptionDunningState: {
        findUnique: jest.fn(async ({ where }: any) => {
          const row = dunningStates.get(where.billingSubscriptionId);
          return row ? { ...row } : null;
        }),
        upsert: jest.fn(async ({ where, create, update }: any) => {
          const key = where.billingSubscriptionId;
          const existing = dunningStates.get(key);
          const next = existing ? { ...existing, ...update } : { ...create };
          dunningStates.set(key, next);
          return { ...next };
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const row = dunningStates.get(where.billingSubscriptionId);
          const next = { ...row, ...data };
          dunningStates.set(where.billingSubscriptionId, next);
          return next;
        }),
      },
      billingDunningReminderMilestone: {
        create: jest.fn(async ({ data }: any) => {
          if (reminderClaims.has(data.idempotencyKey)) {
            const error = new Error('unique');
            (error as any).code = 'P2002';
            throw error;
          }
          reminderClaims.set(data.idempotencyKey, { ...data });
          return data;
        }),
      },
    };

    service = new GraceStateService(prisma);
    process.env.OPD01_DUNNING_ACTIVE = 'true';
  });

  afterEach(() => {
    delete process.env.OPD01_DUNNING_ACTIVE;
  });

  it('does not reset grace anchor on repeated payment failures', async () => {
    const observedAt = new Date('2026-04-01T12:00:00.000Z');
    await service.onPaymentFailureObserved({
      organizationId: orgId,
      billingSubscriptionId: subId,
      observedAt,
    });
    const first = dunningStates.get(subId);
    expect(first.graceAnchorAt.toISOString()).toBe('2026-04-01T00:00:00.000Z');

    await service.onPaymentFailureObserved({
      organizationId: orgId,
      billingSubscriptionId: subId,
      observedAt: new Date('2026-04-05T09:00:00.000Z'),
    });
    const second = dunningStates.get(subId);
    expect(second.graceAnchorAt.toISOString()).toBe(first.graceAnchorAt.toISOString());
  });

  it('claims each reminder milestone at most once (0/3/7/12/14)', async () => {
    const anchor = new Date('2026-05-01T08:00:00.000Z');
    dunningStates.set(subId, {
      organizationId: orgId,
      billingSubscriptionId: subId,
      phase: BillingDunningPhase.IN_GRACE,
      graceAnchorAt: anchor,
      productiveSuspendedAt: null,
    });

    const asOf = new Date('2026-05-15T10:00:00.000Z');
    const firstPass = await service.claimAllDueReminderMilestones({
      organizationId: orgId,
      billingSubscriptionId: subId,
      asOf,
    });
    expect(firstPass.filter((r) => r.newlyClaimed).map((r) => r.milestoneDay)).toEqual([
      0, 3, 7, 12, 14,
    ]);
    expect(reminderClaims.size).toBe(5);

    const secondPass = await service.claimAllDueReminderMilestones({
      organizationId: orgId,
      billingSubscriptionId: subId,
      asOf,
    });
    expect(secondPass.every((r) => r.newlyClaimed === false)).toBe(true);
  });

  it('clears dunning state on settlement without deleting anchor history fields', async () => {
    dunningStates.set(subId, {
      organizationId: orgId,
      billingSubscriptionId: subId,
      phase: BillingDunningPhase.SUSPENDED,
      graceAnchorAt: new Date('2026-07-01T00:00:00.000Z'),
      productiveSuspendedAt: new Date('2026-07-15T00:00:00.000Z'),
    });

    await service.onSettlementObserved({
      organizationId: orgId,
      billingSubscriptionId: subId,
      observedAt: new Date('2026-07-20T10:00:00.000Z'),
    });

    const cleared = dunningStates.get(subId);
    expect(cleared.phase).toBe(BillingDunningPhase.CLEARED);
    expect(cleared.clearedAt).toBeInstanceOf(Date);
    expect(cleared.productiveSuspendedAt).toBeNull();
    expect(cleared.graceAnchorAt).toBeInstanceOf(Date);
  });
});