import {
  OPD01_REMINDER_MILESTONE_DAYS,
  OPD01_STANDARD_GRACE_CALENDAR_DAYS,
  type Opd01ReminderMilestoneDay,
} from './opd01-dunning.registry';

export function startOfUtcCalendarDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** Whole UTC calendar days elapsed since anchor day (anchor day = 0). */
export function calendarDaysSinceGraceAnchor(anchorAt: Date, asOf: Date): number {
  const anchorDay = startOfUtcCalendarDay(anchorAt).getTime();
  const asOfDay = startOfUtcCalendarDay(asOf).getTime();
  const msPerDay = 86_400_000;
  return Math.floor((asOfDay - anchorDay) / msPerDay);
}

export function gracePeriodEndsAtFromAnchor(anchorAt: Date): Date {
  const anchorDay = startOfUtcCalendarDay(anchorAt);
  const end = new Date(anchorDay.getTime());
  end.setUTCDate(end.getUTCDate() + OPD01_STANDARD_GRACE_CALENDAR_DAYS);
  return end;
}

export function isOpd01ProductiveSuspensionDue(anchorAt: Date, asOf: Date): boolean {
  return calendarDaysSinceGraceAnchor(anchorAt, asOf) >= OPD01_STANDARD_GRACE_CALENDAR_DAYS;
}

export function buildOpd01ReminderIdempotencyKey(input: {
  organizationId: string;
  billingSubscriptionId: string;
  milestoneDay: Opd01ReminderMilestoneDay;
}): string {
  return `opd01-dunning:${input.organizationId}:${input.billingSubscriptionId}:day:${input.milestoneDay}`;
}

export function listOpd01MilestonesDueForCalendarDay(
  anchorAt: Date,
  asOf: Date,
): Opd01ReminderMilestoneDay[] {
  const elapsed = calendarDaysSinceGraceAnchor(anchorAt, asOf);
  return OPD01_REMINDER_MILESTONE_DAYS.filter((day) => day <= elapsed);
}