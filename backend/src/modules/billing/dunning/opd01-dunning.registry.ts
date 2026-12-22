/** OPD-01 feature flag — default off until armed per environment. */
export const OPD01_DUNNING_ACTIVE_ENV = 'OPD01_DUNNING_ACTIVE' as const;

/** Standard productive grace window (calendar days). */
export const OPD01_STANDARD_GRACE_CALENDAR_DAYS = 14;

/** Reminder / suspension milestones relative to grace anchor (calendar days). */
export const OPD01_REMINDER_MILESTONE_DAYS = [0, 3, 7, 12, 14] as const;

export type Opd01ReminderMilestoneDay = (typeof OPD01_REMINDER_MILESTONE_DAYS)[number];

export function isOpd01DunningActive(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[OPD01_DUNNING_ACTIVE_ENV] === 'true';
}