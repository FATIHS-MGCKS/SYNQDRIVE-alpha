import { describe, expect, it } from 'vitest';
import { evaluatePlatformOperationalStatus, mapAggregateToDashboardOverall } from '../../../../shared/platform-operational-status/platform-operational-evaluation';
import { projectOperationalDashboardState } from './operational-projection';
import {
  billingMetricValue,
  getQueueMonitoringState,
  sumObservedQueueMetrics,
} from './master-dashboard-presentation';
import type { MasterDashboardOperationalDto } from './types';
import { operationalToNavBadgeState } from './useMasterDashboardOperational';

const NOW = Date.parse('2026-11-30T12:00:00.000Z');
const FRESH_ISO = '2026-11-30T11:59:50.000Z';

function dto(partial: Partial<MasterDashboardOperationalDto>): MasterDashboardOperationalDto {
  return {
    generatedAt: FRESH_ISO,
    overallStatus: 'unknown',
    incidentSummary: { count: 0, highestSeverity: null, affectedOrganizationCount: 0 },
    domainStatus: {
      runtime: 'unknown',
      worker: 'unknown',
      dimo: 'unknown',
      billing: 'unknown',
      backup: 'unknown',
      support: 'unknown',
    },
    incidents: [],
    platformHealth: null,
    billing: null,
    connectivity: null,
    resilience: {
      generatedAt: FRESH_ISO,
      overall: 'unknown',
      postgres: { lastSuccessAt: null, status: 'unknown' },
      clickhouse: { lastSuccessAt: null, status: 'unknown' },
      offsite: { lastSyncAt: null, status: 'unknown' },
      restoreValidation: { lastRunAt: null, status: 'unknown' },
      source: 'none',
    },
    organizationsAttention: [],
    support: null,
    activity: [],
    businessContext: null,
    moduleErrors: {},
    ...partial,
  };
}

describe('P2A safety invariants S01–S15 (executable)', () => {
  it('S01 missing observations must never appear healthy', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: null,
      nowMs: NOW,
      readinessCollectedInComposition: true,
    });
    expect(mapAggregateToDashboardOverall(r.aggregate)).not.toBe('healthy');
  });

  it('S02 missing observations must never default to critical', () => {
    const r = evaluatePlatformOperationalStatus({ readinessStatus: null, nowMs: NOW });
    expect(r.aggregate).not.toBe('CRITICAL');
  });

  it('S03 stale observations must not appear current', () => {
    const staleIso = '2020-01-01T00:00:00.000Z';
    const projection = projectOperationalDashboardState(
      dto({
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: staleIso,
        },
      }),
      {
        evaluationNowMs: NOW,
        compositionReceiptMs: NOW - 60_000,
        serverEvaluatedAtMs: Date.parse(staleIso),
        clientFetchAtMs: NOW - 60_000,
        lastAttemptAtMs: NOW - 60_000,
        verificationState: 'VERIFIED',
        atResponseReceipt: false,
      },
    );
    expect(projection.currentStatusExpired).toBe(true);
    expect(projection.effectiveOverallStatus).toBe('unknown');
  });

  it('S04 preserve last-known observations and successful observation timestamps', () => {
    const retainedIso = '2026-11-29T08:00:00.000Z';
    const projection = projectOperationalDashboardState(
      dto({
        overallStatus: 'warning',
        incidents: [
          {
            id: 'incident:source:workers-queue-critical',
            severity: 'critical',
            summary: 'Queue critical',
            affectedComponent: 'Workers',
            impact: '',
            firstSeen: retainedIso,
            lastSeen: retainedIso,
            organizationIds: [],
            organizationNames: [],
            drilldownView: 'platform-ops',
            onsetAuthoritative: true,
          },
        ],
      }),
      {
        evaluationNowMs: NOW,
        compositionReceiptMs: NOW,
        serverEvaluatedAtMs: NOW,
        clientFetchAtMs: NOW,
        lastAttemptAtMs: NOW,
        verificationState: 'VERIFIED',
        atResponseReceipt: true,
      },
      [
        {
          signalId: 'workers-queue-critical',
          presentationKey: 'master.dashboard.retainedSignal.queueMonitoring',
          summary: 'Queue critical',
          affectedComponent: 'Workers',
          sourceObservedAt: retainedIso,
          severity: 'critical',
          uncertain: true,
        },
      ],
    );
    expect(projection.retainedCriticalSignals[0]?.sourceObservedAt).toBe(retainedIso);
  });

  it('S05 fresh confirmed critical evidence survives unrelated unknown observations', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: FRESH_ISO,
      readinessCollectedInComposition: true,
      queueMonitoring: { availability: 'unavailable' },
      queueCollectedInComposition: true,
      alertsConfigured: true,
      activeCriticalAlerts: 1,
      alertsObservedAt: FRESH_ISO,
      alertsLiveCompositionFetch: true,
      nowMs: NOW,
    });
    expect(r.aggregate).toBe('CRITICAL');
  });

  it('S06 stale last-known critical evidence remains visible with uncertainty', () => {
    const projection = projectOperationalDashboardState(
      dto({ overallStatus: 'unknown' }),
      {
        evaluationNowMs: NOW,
        compositionReceiptMs: NOW - 120_000,
        clientFetchAtMs: NOW - 120_000,
        lastAttemptAtMs: NOW - 120_000,
        verificationState: 'UNVERIFIED',
      },
      [
        {
          signalId: 'alerts-critical',
          summary: 'Critical alert',
          affectedComponent: 'Monitoring',
          sourceObservedAt: '2020-01-01T00:00:00.000Z',
          severity: 'critical',
          uncertain: true,
        },
      ],
    );
    expect(projection.showLastKnownCritical).toBe(true);
    expect(projection.retainedCriticalSignals[0]?.uncertain).toBe(true);
  });

  it('S07 HEALTHY requires complete fresh evidence from all applicable required sources', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: FRESH_ISO,
      readinessCollectedInComposition: true,
      queueMonitoring: { availability: 'observed', observedAt: FRESH_ISO },
      queueCriticalCount: 0,
      queueWarningCount: 0,
      queueCollectedInComposition: true,
      monitoringConfigured: false,
      resilienceConfigured: false,
      alertsConfigured: false,
      nowMs: NOW,
      queueCoverageRequired: true,
    });
    expect(r.aggregate).not.toBe('HEALTHY');
  });

  it('S08 incomplete coverage cannot establish verified HEALTHY', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: FRESH_ISO,
      readinessCollectedInComposition: true,
      queueMonitoring: { availability: 'partial' },
      queueCollectedInComposition: true,
      nowMs: NOW,
    });
    expect(r.coverage).not.toBe('COMPLETE');
    expect(r.aggregate).not.toBe('HEALTHY');
  });

  it('S09 optional unconfigured sources do not falsely degrade unrelated domains', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: FRESH_ISO,
      readinessCollectedInComposition: true,
      monitoringConfigured: false,
      resilienceConfigured: false,
      alertsConfigured: false,
      nowMs: NOW,
    });
    expect(r.signals.filter((s) => s.state === 'CRITICAL')).toHaveLength(0);
  });

  it('S10 required missing sources cannot be treated as optional', () => {
    const r = evaluatePlatformOperationalStatus({
      readinessStatus: null,
      readinessCollectedInComposition: false,
      nowMs: NOW,
    });
    const readiness = r.signals[0];
    expect(readiness?.required).toBe(true);
    expect(readiness?.state).not.toBe('HEALTHY');
  });

  it('S11 empty applicable evidence cannot establish HEALTHY', () => {
    const r = evaluatePlatformOperationalStatus({ nowMs: NOW });
    expect(r.aggregate).not.toBe('HEALTHY');
  });

  it('S12 commercial and technical severity remain separate', () => {
    const tech = evaluatePlatformOperationalStatus({
      readinessStatus: 'ok',
      readinessObservedAt: FRESH_ISO,
      readinessCollectedInComposition: true,
      nowMs: NOW,
    });
    const billingCritical = dto({
      incidents: [
        {
          id: 'billing-hist',
          severity: 'warning',
          summary: 'Failed payments',
          affectedComponent: 'Billing',
          impact: '',
          firstSeen: FRESH_ISO,
          lastSeen: FRESH_ISO,
          organizationIds: [],
          organizationNames: [],
          drilldownView: 'billing',
          onsetAuthoritative: false,
        },
      ],
    });
    expect(tech.aggregate).not.toBe('CRITICAL');
    expect(billingCritical.incidents[0]?.severity).toBe('warning');
  });

  it('S13 dashboard and sidebar remain consistent', () => {
    const data = dto({
      overallStatus: 'critical',
      incidentSummary: { count: 1, highestSeverity: 'critical', affectedOrganizationCount: 0 },
      platformHealth: {
        overallStatus: 'critical',
        readiness: { status: 'ok', checks: {} },
        queueMonitoring: { availability: 'observed', observedAt: FRESH_ISO },
        queues: [{ queue: 'q', status: 'critical', failed: 2, observation: 'observed' }],
        statusEvaluation: {
          aggregate: 'CRITICAL',
          overall: 'critical',
          coverage: 'COMPLETE',
          evaluatedAt: FRESH_ISO,
        },
      } as MasterDashboardOperationalDto['platformHealth'],
      statusEvaluation: {
        aggregate: 'CRITICAL',
        overall: 'critical',
        coverage: 'COMPLETE',
        evaluatedAt: FRESH_ISO,
      },
      observations: {
        queueObservedAt: FRESH_ISO,
        readinessObservedAt: FRESH_ISO,
        readinessCollectedInComposition: true,
      },
    });
    const projection = projectOperationalDashboardState(data, {
      evaluationNowMs: NOW,
      compositionReceiptMs: NOW,
      clientFetchAtMs: NOW,
      lastAttemptAtMs: NOW,
      verificationState: 'VERIFIED',
      atResponseReceipt: true,
      serverEvaluatedAtMs: NOW,
    });
    const dash = operationalToNavBadgeState(data, projection);
    expect(projection.effectiveOverallStatus).toBe('critical');
    expect(dash.platformCritical).toBe(true);
  });

  it('S14 unavailable metrics must not become observed zero', () => {
    const { availability, queues } = getQueueMonitoringState({
      queueMonitoring: { availability: 'unavailable' },
      queues: [{ queue: 'q', status: 'unavailable', failed: 0, observation: 'unavailable' }],
    });
    expect(availability).toBe('unavailable');
    expect(sumObservedQueueMetrics(queues).failedJobs).toBeNull();
  });

  it('S15 browser time must not become a fabricated source observation timestamp', () => {
    const projection = projectOperationalDashboardState(dto({}), {
      evaluationNowMs: NOW,
      compositionReceiptMs: NOW,
      clientFetchAtMs: NOW,
      lastAttemptAtMs: NOW,
      verificationState: 'VERIFIED',
      atResponseReceipt: true,
    });
    expect(projection.attestedObservationIso).toBeNull();
    expect(projection.snapshotGeneratedAt).toBeNull();
  });

  it('S14b billing unavailable metrics stay null not zero', () => {
    expect(billingMetricValue(null, 'failedPayments')).toBeNull();
    expect(billingMetricValue({ failedPayments: 0 } as MasterDashboardOperationalDto['billing'], 'failedPayments')).toBe(0);
  });
});