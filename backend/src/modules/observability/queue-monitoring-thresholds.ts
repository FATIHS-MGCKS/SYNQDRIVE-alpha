/**
 * Canonical BullMQ depth thresholds (OD-MD-QUEUE-THRESHOLD-ALIGN option A).
 * Single source for QueueMonitoringService and Master Dashboard processing presentation.
 */
export const QUEUE_MONITORING_DELAYED_CRITICAL_ABOVE = 50 as const;
export const QUEUE_MONITORING_DELAYED_WARNING_ABOVE = 10 as const;
export const QUEUE_MONITORING_WAITING_WARNING_ABOVE = 100 as const;