import { BillingDunningPhase } from '@prisma/client';
import { BillingDunningNotificationProcessorService } from './billing-dunning-notification.processor.service';
import { buildOpd01DunningNotificationSendIdempotencyKey } from './opd01-dunning-notification.pure';

describe('BillingDunningNotificationProcessorService (OPD-01 notifications)', () => {
  const orgId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
  const subId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

  let prisma: {
    billingSubscriptionDunningState: { findMany: jest.Mock };
  };
  let graceState: {
    claimAllDueReminderMilestones: jest.Mock;
    onPaymentFailureObserved: jest.Mock;
  };
  let sender: { sendOpd01DunningReminder: jest.Mock };
  let service: BillingDunningNotificationProcessorService;

  beforeEach(() => {
    prisma = {
      billingSubscriptionDunningState: {
        findMany: jest.fn(async () => []),
      },
    };
    graceState = {
      claimAllDueReminderMilestones: jest.fn(async () => []),
      onPaymentFailureObserved: jest.fn(),
    };
    sender = {
      sendOpd01DunningReminder: jest.fn(async () => ({
        success: true,
        skipped: true,
        skipReason: 'already_sent',
        retryable: false,
      })),
    };
    service = new BillingDunningNotificationProcessorService(
      prisma as any,
      graceState as any,
      sender as any,
    );
    process.env.OPD01_DUNNING_ACTIVE = 'true';
    process.env.OPD01_NOTIFICATIONS = 'true';
  });

  afterEach(() => {
    delete process.env.OPD01_DUNNING_ACTIVE;
    delete process.env.OPD01_NOTIFICATIONS;
  });

  it('is inactive when OPD01_NOTIFICATIONS is off', async () => {
    delete process.env.OPD01_NOTIFICATIONS;
    const results = await service.processActiveDunningBatch();
    expect(results).toEqual([]);
    expect(prisma.billingSubscriptionDunningState.findMany).not.toHaveBeenCalled();
  });

  it('does not reset grace anchor — never calls payment failure ingress', async () => {
    prisma.billingSubscriptionDunningState.findMany.mockResolvedValueOnce([
      { organizationId: orgId, billingSubscriptionId: subId },
    ]);
    graceState.claimAllDueReminderMilestones.mockResolvedValueOnce([
      {
        milestoneDay: 3,
        idempotencyKey: `opd01-dunning:${orgId}:${subId}:day:3`,
        newlyClaimed: false,
      },
    ]);

    await service.processActiveDunningBatch();
    expect(graceState.onPaymentFailureObserved).not.toHaveBeenCalled();
    expect(graceState.claimAllDueReminderMilestones).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        billingSubscriptionId: subId,
      }),
    );
  });

  it('duplicate reminder notification keys noop via sender already_sent', async () => {
    const idemKey = `opd01-dunning:${orgId}:${subId}:day:7`;
    prisma.billingSubscriptionDunningState.findMany.mockResolvedValueOnce([
      { organizationId: orgId, billingSubscriptionId: subId },
    ]);
    graceState.claimAllDueReminderMilestones.mockResolvedValueOnce([
      { milestoneDay: 7, idempotencyKey: idemKey, newlyClaimed: false },
    ]);

    const results = await service.processActiveDunningBatch();
    expect(sender.sendOpd01DunningReminder).toHaveBeenCalledWith(
      expect.objectContaining({ reminderIdempotencyKey: idemKey }),
    );
    expect(results[0]?.outcome).toBe('skipped_already_sent');
    expect(buildOpd01DunningNotificationSendIdempotencyKey(idemKey)).toBe(
      `opd01-notify:${idemKey}`,
    );
  });

  it('scans only in-grace or suspended dunning states', async () => {
    await service.processActiveDunningBatch();
    expect(prisma.billingSubscriptionDunningState.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          phase: { in: [BillingDunningPhase.IN_GRACE, BillingDunningPhase.SUSPENDED] },
          graceAnchorAt: { not: null },
        },
      }),
    );
  });
});