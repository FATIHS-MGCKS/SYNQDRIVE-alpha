import type { Opd01ReminderMilestoneDay } from '../dunning/opd01-dunning.registry';

const OPD01_DUNNING_REMINDER_EVENT_PREFIX = 'billing.opd01.dunning.reminder.day' as const;

export function opd01DunningReminderEventType(milestoneDay: Opd01ReminderMilestoneDay): string {
  return `${OPD01_DUNNING_REMINDER_EVENT_PREFIX}${milestoneDay}`;
}

/** Durable send idempotency for OPD-01 reminder emails (separate from milestone claim rows). */
export function buildOpd01DunningNotificationSendIdempotencyKey(
  reminderMilestoneIdempotencyKey: string,
): string {
  return `opd01-notify:${reminderMilestoneIdempotencyKey}`;
}