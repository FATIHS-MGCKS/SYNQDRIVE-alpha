/**
 * Consumer-safe Platform Ops alert projection (P2B.4).
 * No passthrough of Alertmanager annotations or arbitrary label text.
 */
import { createHash } from 'crypto';

export const CONSUMER_PLATFORM_OPS_SEVERITIES = ['critical', 'warning', 'info'] as const;

const CONSUMER_OPS_ALERT_CATALOG: Record<
  string,
  { alertname: string; summary: string; component: string }
> = {
  IamSeedAdminEnabledInProduction: {
    alertname: 'IamSeedAdminEnabledInProduction',
    summary: 'IAM seed-admin exposure is flagged for production review.',
    component: 'Iam',
  },
  DiV0S4OperationalMetricsStale: {
    alertname: 'DiV0S4OperationalMetricsStale',
    summary: 'Driving-intelligence S4 operational metrics are stale.',
    component: 'S4',
  },
  HighErrorRate: {
    alertname: 'PlatformHighErrorRate',
    summary: 'Critical API error rate in the selected monitoring window.',
    component: 'Platform',
  },
  UnhealthyWorkers: {
    alertname: 'PlatformUnhealthyWorkers',
    summary: 'One or more workers report elevated failure rates.',
    component: 'Workers',
  },
};

export function mapConsumerOpsComponent(raw: string): string {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'polling') return 'Polling';
  if (lower === 'workers' || lower === 'bullmq') return 'Workers';
  if (lower === 'iam') return 'Iam';
  if (lower.includes('driving_intelligence') || lower.includes('s4') || lower === 'di_s4') return 'S4';
  return 'Platform';
}

export function resolveConsumerOpsAlertIdentity(sourceAlertname: string): {
  alertname: string;
  summary: string;
  component?: string;
} {
  const direct = CONSUMER_OPS_ALERT_CATALOG[sourceAlertname];
  if (direct) {
    return { alertname: direct.alertname, summary: direct.summary, component: direct.component };
  }
  if (sourceAlertname.startsWith('DiV0S4')) {
    return {
      alertname: 'DiV0S4OperationalAlert',
      summary: 'A driving-intelligence S4 monitoring alert is active.',
      component: 'S4',
    };
  }
  const fingerprint = createHash('sha256').update(sourceAlertname).digest('hex').slice(0, 10);
  return {
    alertname: `PlatformAlert:${fingerprint}`,
    summary: 'A platform monitoring alert is active in the selected window.',
  };
}