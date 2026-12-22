import {
  buildOpd01ReminderIdempotencyKey,
  calendarDaysSinceGraceAnchor,
  gracePeriodEndsAtFromAnchor,
  listOpd01MilestonesDueForCalendarDay,
  startOfUtcCalendarDay,
} from './opd01-dunning.pure';

describe('opd01-dunning.pure', () => {
  const orgId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
  const subId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

  it('counts UTC calendar days from anchor (day 0 = anchor date)', () => {
    const anchor = new Date('2026-01-10T23:30:00.000Z');
    expect(calendarDaysSinceGraceAnchor(anchor, new Date('2026-01-10T01:00:00.000Z'))).toBe(0);
    expect(calendarDaysSinceGraceAnchor(anchor, new Date('2026-01-13T12:00:00.000Z'))).toBe(3);
    expect(calendarDaysSinceGraceAnchor(anchor, new Date('2026-01-24T00:00:00.000Z'))).toBe(14);
  });

  it('computes grace period end at anchor + 14 calendar days', () => {
    const anchor = startOfUtcCalendarDay(new Date('2026-03-01T15:00:00.000Z'));
    const end = gracePeriodEndsAtFromAnchor(anchor);
    expect(end.toISOString()).toBe('2026-03-15T00:00:00.000Z');
  });

  it('lists milestones due through current calendar day', () => {
    const anchor = new Date('2026-06-01T10:00:00.000Z');
    expect(listOpd01MilestonesDueForCalendarDay(anchor, new Date('2026-06-01T20:00:00.000Z'))).toEqual([
      0,
    ]);
    expect(listOpd01MilestonesDueForCalendarDay(anchor, new Date('2026-06-04T20:00:00.000Z'))).toEqual([
      0, 3,
    ]);
    expect(listOpd01MilestonesDueForCalendarDay(anchor, new Date('2026-06-15T08:00:00.000Z'))).toEqual([
      0, 3, 7, 12, 14,
    ]);
  });

  it('builds stable reminder idempotency keys per milestone day', () => {
    expect(
      buildOpd01ReminderIdempotencyKey({
        organizationId: orgId,
        billingSubscriptionId: subId,
        milestoneDay: 7,
      }),
    ).toBe(`opd01-dunning:${orgId}:${subId}:day:7`);
  });
});