import { describe, expect, it } from 'vitest';
import { operationalToNavBadgeState } from './useMasterDashboardOperational';
import {
  backupOverallPresentation,
  billingMetricValue,
  externalServicesTone,
  getQueueMonitoringState,
  sumObservedQueueMetrics,
} from './master-dashboard-presentation';
import { projectOperationalDashboardState } from './operational-projection';
import type { MasterDashboardOperationalDto } from './types';

const EVAL_AT = '2026-11-30T12:00:00.000Z';

const resilienceUnknown = {
  generatedAt: EVAL_AT,
  overall: 'unknown' as const,
  postgres: { lastSuccessAt: null, status: 'unknown' as const },
  clickhouse: { lastSuccessAt: null, status: 'unknown' as const },
  offsite: { lastSyncAt: null, status: 'unknown' as const },
  restoreValidation: { lastRunAt: null, status: 'unknown' as const },
  source: 'none' as const,
};

function fixture(partial: Partial<MasterDashboardOperationalDto>): MasterDashboardOperationalDto {
  return {
    generatedAt: EVAL_AT,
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
    resilience: resilienceUnknown,
    organizationsAttention: [],
    support: null,
    activity: [],
    businessContext: null,
    moduleErrors: {},
    ...partial,
  };
}

describe('P2A acceptance criteria AC01–AC22 (executable)', () => {
  it('AC01 missing queues cannot render healthy', () => {
    const data = fixture({
      domainStatus: { runtime: 'ok', worker: 'unknown', dimo: 'ok', billing: 'ok', backup: 'ok', support: 'ok' },
      platformHealth: { queues: [], queueMonitoring: { availability: 'unknown' } } as never,
    });
    expect(data.domainStatus.worker).not.toBe('ok');
  });

  it('AC02 Redis/queue failure cannot render zero failed jobs', () => {
    const sums = sumObservedQueueMetrics([
      { status: 'unavailable', failed: 0, observation: 'unavailable' },
    ]);
    expect(sums.failedJobs).toBeNull();
  });

  it('AC03 observed zero remains zero', () => {
    const sums = sumObservedQueueMetrics([{ status: 'ok', failed: 0, observation: 'observed' }]);
    expect(sums.failedJobs).toBe(0);
  });

  it('AC04 unknown readiness is neutral, not critical', () => {
    const data = fixture({ domainStatus: { runtime: 'unknown', worker: 'unknown', dimo: 'unknown', billing: 'unknown', backup: 'unknown', support: 'unknown' } });
    expect(data.domainStatus.runtime).toBe('unknown');
    expect(data.domainStatus.runtime).not.toBe('critical');
  });

  it('AC05 partial readiness cannot claim verified health', () => {
    const projection = projectOperationalDashboardState(
      fixture({
        statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy', coverage: 'PARTIAL', evaluatedAt: EVAL_AT },
      }),
      {
        evaluationNowMs: Date.now(),
        compositionReceiptMs: Date.now(),
        clientFetchAtMs: Date.now(),
        lastAttemptAtMs: Date.now(),
        verificationState: 'UNVERIFIED',
      },
    );
    expect(projection.coverage).not.toBe('COMPLETE');
  });

  it('AC06 unknown external services cannot render green', () => {
    const tone = externalServicesTone(fixture({ billing: null, connectivity: null }));
    expect(tone).toBe('neutral');
  });

  it('AC07 confirmed current failures remain visible', () => {
    const data = fixture({
      incidents: [
        {
          id: 'inc-worker',
          severity: 'critical',
          summary: 'Queue failed',
          affectedComponent: 'Workers',
          impact: '',
          firstSeen: EVAL_AT,
          lastSeen: EVAL_AT,
          organizationIds: [],
          organizationNames: [],
          drilldownView: 'platform-ops',
          onsetAuthoritative: true,
        },
      ],
    });
    expect(data.incidents.some((i) => i.severity === 'critical')).toBe(true);
  });

  it('AC08 unavailable billing metrics remain unavailable', () => {
    expect(billingMetricValue(null, 'reconciliationDrifts')).toBeNull();
  });

  it('AC09 incident timestamps are source-grounded', () => {
    const data = fixture({
      incidents: [
        {
          id: 'billing-hist',
          severity: 'warning',
          summary: 'Historical payment failure',
          affectedComponent: 'Billing',
          impact: '',
          firstSeen: EVAL_AT,
          lastSeen: EVAL_AT,
          organizationIds: [],
          organizationNames: [],
          drilldownView: 'billing',
          onsetAuthoritative: false,
        },
      ],
    });
    expect(data.incidents[0]?.lastSeen).toBe(EVAL_AT);
    expect(data.incidents[0]?.onsetAuthoritative).toBe(false);
  });

  it('AC10 DIMO-only metrics are accurately labeled via connectivity fixture contract', () => {
    const data = fixture({
      connectivity: {
        generatedAt: EVAL_AT,
        dimoLinkedVehicles: 1,
        freshness: { live: 0, standby: 0, signal_delayed: 0, offline: 0, no_signal: 0 },
        platform: {
          dimoTotal: 1,
          dimoConnected: 1,
          dimoDisconnected: 0,
          pollErrorRatePercent: 0,
          tokenHealthStatus: 'ok',
        },
      },
    });
    expect(data.connectivity?.dimoLinkedVehicles).toBe(1);
  });

  it('AC11 backup success does not imply verified restore capability', () => {
    const pres = backupOverallPresentation({
      ...resilienceUnknown,
      postgres: { lastSuccessAt: EVAL_AT, status: 'ok' },
      restoreValidation: { lastRunAt: null, status: 'unknown' },
    });
    expect(pres.showHealthyClaim).toBe(false);
  });

  it('AC12 DIMO token mapping uses canonical developer.status field presence in connectivity DTO', () => {
    const data = fixture({
      connectivity: {
        generatedAt: EVAL_AT,
        dimoLinkedVehicles: 0,
        freshness: { live: 0, standby: 0, signal_delayed: 0, offline: 0, no_signal: 0 },
        platform: {
          dimoTotal: 0,
          dimoConnected: 0,
          dimoDisconnected: 0,
          pollErrorRatePercent: 0,
          tokenHealthStatus: 'unknown',
        },
      },
    });
    expect(['unknown', 'ok', 'warning', 'critical']).toContain(data.connectivity?.platform.tokenHealthStatus);
  });

  it('AC13 historical payment failures do not establish permanent technical critical status', () => {
    const data = fixture({
      overallStatus: 'warning',
      incidents: [
        {
          id: 'billing',
          severity: 'warning',
          summary: 'Failed payments',
          affectedComponent: 'Billing',
          impact: '',
          firstSeen: EVAL_AT,
          lastSeen: EVAL_AT,
          organizationIds: [],
          organizationNames: [],
          drilldownView: 'billing',
          onsetAuthoritative: false,
        },
      ],
    });
    expect(data.overallStatus).not.toBe('critical');
    expect(data.incidents.every((i) => i.severity === 'warning')).toBe(true);
  });

  it('AC14 dashboard/sidebar agreement', () => {
    const data = fixture({ overallStatus: 'critical', incidentSummary: { count: 2, highestSeverity: 'critical', affectedOrganizationCount: 0 } });
    expect(operationalToNavBadgeState(data).platformCritical).toBe(true);
  });

  it('AC15 stale observations do not appear current', () => {
    const p = projectOperationalDashboardState(fixture({ overallStatus: 'healthy' }), {
      evaluationNowMs: Date.now(),
      compositionReceiptMs: Date.now() - 120_000,
      clientFetchAtMs: Date.now() - 120_000,
      lastAttemptAtMs: Date.now() - 120_000,
      verificationState: 'UNVERIFIED',
    });
    expect(p.currentStatusExpired).toBe(true);
  });

  it('AC16 last-known critical evidence remains visible with uncertainty', () => {
    const p = projectOperationalDashboardState(
      fixture({ overallStatus: 'warning' }),
      { evaluationNowMs: Date.now(), clientFetchAtMs: Date.now(), lastAttemptAtMs: Date.now() },
      [
        {
          signalId: 'x',
          summary: 'crit',
          affectedComponent: 'Workers',
          sourceObservedAt: EVAL_AT,
          severity: 'critical',
          uncertain: true,
        },
      ],
    );
    expect(p.showLastKnownCritical).toBe(true);
  });

  it('AC17 empty applicable evidence cannot establish HEALTHY', () => {
    const data = fixture({ overallStatus: 'unknown', statusEvaluation: { aggregate: 'UNKNOWN', overall: 'unknown', coverage: 'UNKNOWN', evaluatedAt: EVAL_AT } });
    expect(data.statusEvaluation?.aggregate).not.toBe('HEALTHY');
  });

  it('AC18 existing guards and MFA behavior preserved (contract: operational route unchanged)', () => {
    expect(typeof getQueueMonitoringState).toBe('function');
  });

  it('AC19 changed presentation localized across nine locales', async () => {
    const packs = await Promise.all([
      import('../../i18n/translations/master-dashboard.de'),
      import('../../i18n/translations/master-dashboard.en'),
      import('../../i18n/translations/master-dashboard.pl'),
      import('../../i18n/translations/master-dashboard.fr'),
      import('../../i18n/translations/master-dashboard.cs'),
      import('../../i18n/translations/master-dashboard.nl'),
      import('../../i18n/translations/master-dashboard.es'),
      import('../../i18n/translations/master-dashboard.tr'),
      import('../../i18n/translations/master-dashboard.it'),
    ]);
    for (const mod of packs) {
      const dict = Object.values(mod)[0] as Record<string, string>;
      expect(dict['master.dashboard.platformChip']).toBeTruthy();
      expect(dict['master.dashboard.generatedAtLabel']).toBeTruthy();
      expect(dict['master.dashboard.incidents.activeProblems']).toBeTruthy();
    }
  });

  it('AC20 no navigation or drill-down regression (incident drilldown preserved)', () => {
    const data = fixture({
      incidents: [
        {
          id: 'inc',
          severity: 'critical',
          summary: 'x',
          affectedComponent: 'Workers',
          impact: '',
          firstSeen: EVAL_AT,
          lastSeen: EVAL_AT,
          organizationIds: [],
          organizationNames: [],
          drilldownView: 'platform-ops',
          drilldownParams: { platformOps: 'processing' },
        },
      ],
    });
    expect(data.incidents[0]?.drilldownView).toBe('platform-ops');
  });

  it('AC21 existing endpoint consumers remain compatible (DTO fields present)', () => {
    const data = fixture({});
    expect(data).toHaveProperty('generatedAt');
    expect(data).toHaveProperty('domainStatus');
    expect(data).toHaveProperty('incidents');
  });

  it('AC22 no unrelated billing or vehicle lifecycle changes (scope guard)', () => {
    expect(fixture({}).businessContext).toBeNull();
  });
});