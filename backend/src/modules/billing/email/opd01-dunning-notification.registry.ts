/** OPD-01 dunning notification scheduler flag — default off until armed per environment. */
export const OPD01_NOTIFICATIONS_ENV = 'OPD01_NOTIFICATIONS' as const;

export const OPD01_DUNNING_NOTIFICATION_BATCH_SIZE = 25 as const;
export const OPD01_DUNNING_NOTIFICATION_WORKER_INTERVAL_MS = 30_000 as const;
export const OPD01_DUNNING_NOTIFICATION_LEADER_KEY = 'billing_opd01_dunning_notifications' as const;

export function isOpd01NotificationsActive(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[OPD01_NOTIFICATIONS_ENV] === 'true';
}