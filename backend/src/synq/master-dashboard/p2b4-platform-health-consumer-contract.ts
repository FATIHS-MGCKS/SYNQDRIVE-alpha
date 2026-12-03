/**
 * Authoritative consumer allowlists for platform-health projection (P2B.4 FIX01/02).
 * Values must match platform-admin composition sources — not regex-invented.
 */
import { QUEUE_NAMES } from '../../workers/queues/queue-names';

export const CONSUMER_READINESS_CHECK_KEYS = [
  'postgres',
  'redis',
  'clickhouse',
  'workers',
  'documentExtraction',
  'schedulerLeader',
  'exp021ActivationScheduler',
] as const;

export const CONSUMER_MONITORING_SYSTEM_HEALTH = ['healthy', 'warning', 'critical'] as const;

export const CONSUMER_DIMO_DEVELOPER_TOKEN_STATUS = ['VALID', 'EXPIRED', 'ERROR', 'NEVER_ACQUIRED'] as const;

export const CONSUMER_PLATFORM_ALERT_TITLES = [
  'High error rate',
  'Elevated error rate',
  'Unhealthy workers',
  'Delayed or stuck jobs',
  'Stale vehicles',
  'Poll failure',
] as const;

export const CONSUMER_AFFECTED_COMPONENTS = ['Polling', 'Workers'] as const;

/** Fixed consumer summaries — no passthrough of provider-generated alert text. */
export const CONSUMER_ALERT_SUMMARY_BY_TITLE: Record<(typeof CONSUMER_PLATFORM_ALERT_TITLES)[number], string> = {
  'High error rate': 'Critical API error rate in the selected monitoring window.',
  'Elevated error rate': 'Elevated API error rate in the selected monitoring window.',
  'Unhealthy workers': 'One or more workers report elevated failure rates.',
  'Delayed or stuck jobs': 'Enrichment jobs are pending beyond the expected threshold.',
  'Stale vehicles': 'Some vehicles have not received telemetry within the expected interval.',
  'Poll failure': 'A telemetry poll job failed in the selected window.',
};

export const CONSUMER_QUEUE_NAME_SET = new Set<string>(Object.values(QUEUE_NAMES));

/** Authoritative DIMO poll job types from platform-admin monitoring composition (not regex-invented). */
export const CONSUMER_POLL_FAILURE_JOB_TYPES = [
  'SNAPSHOT',
  'VEHICLE_SYNC',
  'DTC_POLL',
  'TRIP_TRACKING',
  'TRIP_BEHAVIOR_ENRICHMENT',
  'TIRE_RECALCULATION',
  'TIRE_DS4_SHADOW',
] as const;

export function normalizeConsumerAlertTitle(title: string): (typeof CONSUMER_PLATFORM_ALERT_TITLES)[number] | null {
  if ((CONSUMER_PLATFORM_ALERT_TITLES as readonly string[]).includes(title)) {
    return title as (typeof CONSUMER_PLATFORM_ALERT_TITLES)[number];
  }
  if (title.startsWith('Poll failure:')) {
    return 'Poll failure';
  }
  return null;
}