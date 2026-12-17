import {
  formatDateOnly,
  parseDateOnly,
  zonedDateOnly,
  zonedDateTimeParts,
  zonedDateTimeToUtc,
  zonedStartOfDayToUtc,
} from '@shared/time/iana-timezone.util';

export type MasterDashboardHistoricalBucketGrain = 'DAILY' | 'MONTHLY';

export type MasterDashboardHistoricalBucketBounds = {
  bucketStartUtc: Date;
  bucketEndUtc: Date;
  reportingTimeZone: string;
};

function endExclusiveToInclusiveEnd(startNext: Date): Date {
  return new Date(startNext.getTime() - 1);
}

export function dailyBucketForInstant(
  instant: Date,
  reportingTimeZone: string,
): MasterDashboardHistoricalBucketBounds {
  const dateOnly = zonedDateOnly(instant, reportingTimeZone);
  const bucketStartUtc = zonedStartOfDayToUtc(dateOnly, reportingTimeZone);
  const nextDateOnly = zonedDateOnly(
    new Date(bucketStartUtc.getTime() + 36 * 60 * 60 * 1000),
    reportingTimeZone,
  );
  const nextStart = zonedStartOfDayToUtc(nextDateOnly, reportingTimeZone);
  return {
    bucketStartUtc,
    bucketEndUtc: endExclusiveToInclusiveEnd(nextStart),
    reportingTimeZone,
  };
}

export function monthlyBucketForInstant(
  instant: Date,
  reportingTimeZone: string,
): MasterDashboardHistoricalBucketBounds {
  const parts = zonedDateTimeParts(instant, reportingTimeZone);
  const monthStartOnly = formatDateOnly(parts.year, parts.month, 1);
  const bucketStartUtc = zonedStartOfDayToUtc(monthStartOnly, reportingTimeZone);
  const nextMonth = parts.month === 12 ? { year: parts.year + 1, month: 1 } : { year: parts.year, month: parts.month + 1 };
  const nextMonthStartOnly = formatDateOnly(nextMonth.year, nextMonth.month, 1);
  const nextStart = zonedStartOfDayToUtc(nextMonthStartOnly, reportingTimeZone);
  return {
    bucketStartUtc,
    bucketEndUtc: endExclusiveToInclusiveEnd(nextStart),
    reportingTimeZone,
  };
}

/** Previous calendar day in reporting TZ (for scheduled daily aggregation). */
export function previousDailyBucket(
  reference: Date,
  reportingTimeZone: string,
): MasterDashboardHistoricalBucketBounds {
  const todayDateOnly = zonedDateOnly(reference, reportingTimeZone);
  const todayStart = zonedStartOfDayToUtc(todayDateOnly, reportingTimeZone);
  const previousInstant = new Date(todayStart.getTime() - 1);
  return dailyBucketForInstant(previousInstant, reportingTimeZone);
}

/** Next calendar day bucket strictly after `bucketStartUtc` in reporting TZ. */
export function nextDailyBucketAfter(
  bucketStartUtc: Date,
  reportingTimeZone: string,
): MasterDashboardHistoricalBucketBounds {
  const dateOnly = zonedDateOnly(bucketStartUtc, reportingTimeZone);
  const start = zonedStartOfDayToUtc(dateOnly, reportingTimeZone);
  const nextInstant = new Date(start.getTime() + 36 * 60 * 60 * 1000);
  return dailyBucketForInstant(nextInstant, reportingTimeZone);
}

/** Previous calendar month in reporting TZ. */
export function previousMonthlyBucket(
  reference: Date,
  reportingTimeZone: string,
): MasterDashboardHistoricalBucketBounds {
  const parts = zonedDateTimeParts(reference, reportingTimeZone);
  const currentMonthStart = zonedStartOfDayToUtc(
    formatDateOnly(parts.year, parts.month, 1),
    reportingTimeZone,
  );
  const previousInstant = new Date(currentMonthStart.getTime() - 1);
  return monthlyBucketForInstant(previousInstant, reportingTimeZone);
}

export function dateOnlyFromBucketStart(
  bucketStartUtc: Date,
  reportingTimeZone: string,
): string {
  return zonedDateOnly(bucketStartUtc, reportingTimeZone);
}

/** Validates bucket metadata round-trips for a date-only anchor (tests). */
export function zonedStartOfMonthToUtc(year: number, month: number, timeZone: string): Date {
  const dateOnly = formatDateOnly(year, month, 1);
  parseDateOnly(dateOnly);
  return zonedDateTimeToUtc(
    { year, month, day: 1, hour: 0, minute: 0, second: 0, millisecond: 0 },
    timeZone,
    'COMPATIBLE',
  );
}