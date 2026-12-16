import { DASHBOARD_INCIDENT_SOURCE_IDS } from '../../../../synq/platform-operational-status/dashboard-incident-identity';
import { buildDashboardIncidents } from '../../../../synq/platform-operational-status/platform-operational-dashboard-projection';
import {
  aggregateMasterDashboardActionCenter,
  compareActionCenterItems,
} from './master-dashboard-action-center-aggregation.util';

const EVAL_AT = '2026-12-15T12:00:00.000Z';

const resilienceUnknown = {
  generatedAt: EVAL_AT,
  overall: 'unknown' as const,
  postgres: { lastSuccessAt: null, status: 'unknown' as const },
  clickhouse: { lastSuccessAt: null, status: 'unknown' as const },
  offsite: { lastSyncAt: null, status: 'unknown' as const },
  restoreValidation: { lastRunAt: null, status: 'unknown' as const },
  source: 'none' as const,
};

describe('master-dashboard-action-center-aggregation (P6-ACT-01)', () => {
  it('uses stable incident sourceId from buildDashboardIncidents', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'observed' },
        queues: [{ status: 'critical', failed: 2, observation: 'observed' }],
      },
      billing: null,
      resilience: resilienceUnknown,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    const payload = aggregateMasterDashboardActionCenter({
      incidents,
      orgAttentionItems: [],
      orgQueryFailed: false,
      evaluatedAt: EVAL_AT,
      asOf: EVAL_AT,
    });
    expect(payload.items[0]?.sourceId).toBe(DASHBOARD_INCIDENT_SOURCE_IDS.workersQueueCritical);
    expect(payload.items[0]?.channel).toBe('TECHNICAL');
    expect(payload.contractVersion).toBe('1.1.0');
    expect(payload.summary.technicalAttentionPeak).toBe('critical');
    expect(payload.summary.channelRollup.TECHNICAL.criticalCount).toBe(1);
  });

  it('sorts deterministically by severity then sourceId', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'observed' },
        queues: [{ status: 'critical', failed: 1, observation: 'observed' }],
      },
      billing: { failedPayments: 1, pastDueSubscriptions: 0, stripeSyncErrors: 0, missingPaymentMethods: 0 },
      resilience: { ...resilienceUnknown, overall: 'warning' },
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    const payload = aggregateMasterDashboardActionCenter({
      incidents,
      orgAttentionItems: [
        {
          organizationId: 'org_b',
          organizationName: 'B',
          reasons: ['PAST_DUE'],
          severity: 'warning',
        },
        {
          organizationId: 'org_a',
          organizationName: 'A',
          reasons: ['RECONCILIATION_DRIFT'],
          severity: 'critical',
        },
      ],
      orgQueryFailed: false,
      evaluatedAt: EVAL_AT,
      asOf: EVAL_AT,
    });
    const ids = payload.items.map((i) => i.sourceId);
    const sortedCopy = [...payload.items].sort(compareActionCenterItems);
    expect(payload.items).toEqual(sortedCopy);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('organization:attention:org_a');
    expect(ids).toContain(DASHBOARD_INCIDENT_SOURCE_IDS.workersQueueCritical);
    expect(ids).toContain(DASHBOARD_INCIDENT_SOURCE_IDS.billingFailedPayments);
    const billingItem = payload.items.find((i) => i.sourceId === DASHBOARD_INCIDENT_SOURCE_IDS.billingFailedPayments);
    expect(billingItem?.channel).toBe('COMMERCIAL');
    expect(payload.summary.channelRollup.COMMERCIAL.warningCount).toBeGreaterThanOrEqual(1);
    expect(payload.summary.technicalAttentionPeak).toBe('critical');
  });

  it('marks listComplete false when organization attention query fails', () => {
    const payload = aggregateMasterDashboardActionCenter({
      incidents: [],
      orgAttentionItems: [],
      orgQueryFailed: true,
      evaluatedAt: EVAL_AT,
      asOf: EVAL_AT,
    });
    expect(payload.listComplete).toBe(false);
    expect(payload.summary.totalCount).toBe(0);
  });
});