import {
  DASHBOARD_INCIDENT_SOURCE_IDS,
  formatDashboardIncidentSourceId,
} from '../../synq/platform-operational-status/dashboard-incident-identity';
import { buildDashboardIncidents } from '../../synq/platform-operational-status/platform-operational-dashboard-projection';
import {
  aggregateMasterDashboardActionCenter,
  compareActionCenterItems,
} from './master-dashboard-read-model/action-center/master-dashboard-action-center-aggregation.util';
import {
  extractRetainedCriticalSignals,
  mergeRetainedCriticalSignals,
  type OperationalClientProjectionContext,
  type OperationalDashboardObservationDto,
} from '../../synq/platform-operational-status/operational-client-projection';

const EVAL_AT = '2026-12-15T14:00:00.000Z';

const resilienceNone = {
  generatedAt: EVAL_AT,
  overall: 'unknown' as const,
  postgres: { lastSuccessAt: null, status: 'unknown' as const },
  clickhouse: { lastSuccessAt: null, status: 'unknown' as const },
  offsite: { lastSyncAt: null, status: 'unknown' as const },
  restoreValidation: { lastRunAt: null, status: 'unknown' as const },
  source: 'none' as const,
};

function receiptCtx(evaluatedAt: string): OperationalClientProjectionContext {
  const ms = Date.parse(evaluatedAt);
  return {
    evaluationNowMs: ms,
    compositionReceiptMs: ms,
    serverEvaluatedAtMs: ms,
    clientFetchAtMs: ms,
    lastAttemptAtMs: ms,
    atResponseReceipt: true,
    verificationState: 'VERIFIED',
  };
}

describe('Master Dashboard P6-PR6 incident identity (P6-INC-01 / PAD-DEC-014/015)', () => {
  it('exposes domain:signalRow:stableKey sourceIds (not presentation-derived)', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'observed' },
        queues: [{ status: 'critical', failed: 3, observation: 'observed' }],
      },
      billing: {
        failedPayments: 0,
        pastDueSubscriptions: 0,
        stripeSyncErrors: 0,
        missingPaymentMethods: 0,
        reconciliationDrifts: 2,
      },
      resilience: resilienceNone,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    const ids = incidents.map((i) => i.id);
    expect(ids).toContain(DASHBOARD_INCIDENT_SOURCE_IDS.workersQueueCritical);
    expect(ids).toContain(DASHBOARD_INCIDENT_SOURCE_IDS.billingReconciliationDrifts);
    expect(ids.every((id) => /^[a-z]+:\d+:[a-z0-9._-]+$/i.test(id))).toBe(true);
    expect(ids.some((id) => id.includes('Abgleich') || id.includes('Queue'))).toBe(false);

    const withGermanSummary = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'observed' },
        queues: [{ status: 'critical', failed: 99, observation: 'observed' }],
      },
      billing: null,
      resilience: resilienceNone,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(withGermanSummary[0]?.id).toBe(DASHBOARD_INCIDENT_SOURCE_IDS.workersQueueCritical);
  });

  it('stable sourceId survives Action Center sort (severity then sourceId)', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'observed' },
        queues: [{ status: 'critical', failed: 1, observation: 'observed' }],
      },
      billing: {
        failedPayments: 1,
        pastDueSubscriptions: 0,
        stripeSyncErrors: 0,
        missingPaymentMethods: 0,
        reconciliationDrifts: 1,
      },
      resilience: { ...resilienceNone, overall: 'warning' },
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    const forward = aggregateMasterDashboardActionCenter({
      incidents,
      orgAttentionItems: [],
      orgQueryFailed: false,
      evaluatedAt: EVAL_AT,
      asOf: EVAL_AT,
    });
    const reversed = aggregateMasterDashboardActionCenter({
      incidents: [...incidents].reverse(),
      orgAttentionItems: [],
      orgQueryFailed: false,
      evaluatedAt: EVAL_AT,
      asOf: EVAL_AT,
    });
    expect(forward.items.map((i) => i.sourceId).sort()).toEqual(
      reversed.items.map((i) => i.sourceId).sort(),
    );
    expect([...forward.items].sort(compareActionCenterItems)).toEqual(forward.items);
  });

  it('PAD-DEC-015: incident retained signal resolves when authoritative same-signal healthy snapshot omits it', () => {
    const incidentId = DASHBOARD_INCIDENT_SOURCE_IDS.billingReconciliationDrifts;
    const previous: OperationalDashboardObservationDto = {
      generatedAt: EVAL_AT,
      overallStatus: 'critical',
      statusEvaluation: {
        overall: 'critical',
        evaluatedAt: EVAL_AT,
        coverage: 'COMPLETE',
      },
      observations: { incidentsListComplete: true },
      incidents: [
        {
          id: incidentId,
          severity: 'critical',
          summary: '2 drifts',
          affectedComponent: 'Billing',
          lastSeen: EVAL_AT,
          onsetAuthoritative: true,
        },
      ],
    };
    const healthy: OperationalDashboardObservationDto = {
      generatedAt: EVAL_AT,
      overallStatus: 'healthy',
      statusEvaluation: {
        overall: 'healthy',
        evaluatedAt: EVAL_AT,
        coverage: 'COMPLETE',
      },
      observations: { incidentsListComplete: true },
      incidents: [],
    };
    const ctx = receiptCtx(EVAL_AT);
    const prevRetained = extractRetainedCriticalSignals(previous, ctx);
    expect(prevRetained.some((r) => r.signalId === `incident:${incidentId}`)).toBe(true);
    const merged = mergeRetainedCriticalSignals(prevRetained, healthy, ctx, {
      platformHealthPartial: false,
      responseSuccessful: true,
    });
    expect(merged.some((r) => r.signalId === `incident:${incidentId}`)).toBe(false);
  });

  it('does not resolve retained incident when incidents list is incomplete', () => {
    const incidentId = DASHBOARD_INCIDENT_SOURCE_IDS.workersQueueCritical;
    const previous: OperationalDashboardObservationDto = {
      generatedAt: EVAL_AT,
      overallStatus: 'critical',
      statusEvaluation: { overall: 'critical', evaluatedAt: EVAL_AT, coverage: 'COMPLETE' },
      incidents: [
        {
          id: incidentId,
          severity: 'critical',
          summary: 'queue',
          affectedComponent: 'Workers',
          lastSeen: EVAL_AT,
          onsetAuthoritative: true,
        },
      ],
    };
    const partial: OperationalDashboardObservationDto = {
      generatedAt: EVAL_AT,
      overallStatus: 'healthy',
      statusEvaluation: { overall: 'healthy', evaluatedAt: EVAL_AT, coverage: 'COMPLETE' },
      observations: { incidentsListComplete: false },
      incidents: [],
    };
    const ctx = receiptCtx(EVAL_AT);
    const prevRetained = extractRetainedCriticalSignals(previous, ctx);
    const merged = mergeRetainedCriticalSignals(prevRetained, partial, ctx, {
      platformHealthPartial: false,
      responseSuccessful: true,
    });
    expect(merged.some((r) => r.signalId === `incident:${incidentId}`)).toBe(true);
  });

  it('alert incidents use signal row 9 and stable incidentSourceKey material', () => {
    const id = formatDashboardIncidentSourceId('technical', 9, 'poll-failure:SNAPSHOT:Platform');
    const incidents = buildDashboardIncidents({
      platformHealth: {
        alerts: [
          {
            severity: 'warning',
            title: 'Poll failure: SNAPSHOT',
            summary: 'localized summary must not affect id',
            incidentSourceKey: 'poll-failure:SNAPSHOT',
            affectedComponent: 'Platform',
            firstSeen: EVAL_AT,
            lastSeen: EVAL_AT,
          },
        ],
      },
      billing: null,
      resilience: resilienceNone,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(incidents[0]?.id).toBe(id);
  });

  it('GATE_PHASE_P6_EXIT npm script is registered', () => {
    const { execSync } = require('child_process') as typeof import('child_process');
    const listed = execSync('npm run test:master-dashboard-p6-phase-exit -- --listTests 2>/dev/null | wc -l', {
      cwd: process.cwd(),
      encoding: 'utf8',
      shell: '/bin/bash',
    });
    expect(Number(listed.trim())).toBeGreaterThan(0);
  });
});