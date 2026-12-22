import {
  buildOpd01DunningNotificationSendIdempotencyKey,
  opd01DunningReminderEventType,
} from './opd01-dunning-notification.pure';

describe('opd01-dunning-notification.pure', () => {
  it('maps milestone days to stable billing email event types', () => {
    expect(opd01DunningReminderEventType(0)).toBe('billing.opd01.dunning.reminder.day0');
    expect(opd01DunningReminderEventType(14)).toBe('billing.opd01.dunning.reminder.day14');
  });

  it('builds notification send idempotency keys from milestone claim keys', () => {
    const milestoneKey = 'opd01-dunning:org:sub:day:3';
    expect(buildOpd01DunningNotificationSendIdempotencyKey(milestoneKey)).toBe(
      `opd01-notify:${milestoneKey}`,
    );
  });
});