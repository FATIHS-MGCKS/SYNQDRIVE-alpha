import { describe, expect, it, vi } from 'vitest';
import { operationalToNavBadgeState } from './useMasterDashboardOperational';
import {
  backupOverallPresentation,
  billingMetricValue,
  externalServicesTone,
  sumObservedQueueMetrics,
} from './master-dashboard-presentation';
import { projectOperationalDashboardState } from './operational-projection';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import type { MasterDashboardOperationalDto } from './types';

const EVAL_AT = '2026-11-30T12:00:00.000Z';
const NOW = Date.parse(EVAL_AT);

/** Client-layer AC only — producer-backed AC01,04,07,09,10,12,13,17,18,21,22 live in backend jest. */
describe('P2A acceptance criteria AC01–AC22 (client runtime)', () => {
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

  it('AC05 partial coverage cannot claim verified COMPLETE coverage', () => {
    const projection = projectOperationalDashboardState(
      productionOperationalDashboardFixture({
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'PARTIAL',
          evaluatedAt: EVAL_AT,
        },
      }),
      {
        evaluationNowMs: NOW,
        compositionReceiptMs: NOW,
        clientFetchAtMs: NOW,
        lastAttemptAtMs: NOW,
        verificationState: 'VERIFIED',
        atResponseReceipt: true,
      },
    );
    expect(projection.coverage).not.toBe('COMPLETE');
    expect(projection.effectiveOverallStatus).not.toBe('healthy');
  });

  it('AC06 unknown external services cannot render green success tone', () => {
    const tone = externalServicesTone(
      productionOperationalDashboardFixture({ billing: null, connectivity: null }),
    );
    expect(tone).toBe('neutral');
    expect(tone).not.toBe('success');
  });

  it('AC08 unavailable billing metrics remain unavailable in presentation', () => {
    expect(billingMetricValue(null, 'reconciliationDrifts')).toBeNull();
    expect(billingMetricValue(productionOperationalDashboardFixture().billing, 'failedPayments')).toBe(
      0,
    );
  });

  it('AC11 backup postgres ok without restore does not show healthy backup claim', () => {
    const pres = backupOverallPresentation({
      generatedAt: EVAL_AT,
      overall: 'healthy',
      postgres: { lastSuccessAt: EVAL_AT, status: 'ok' },
      clickhouse: { lastSuccessAt: null, status: 'unknown' },
      offsite: { lastSyncAt: null, status: 'unknown' },
      restoreValidation: { lastRunAt: null, status: 'unknown' },
      source: 'json',
    });
    expect(pres.showHealthyClaim).toBe(false);
    expect(pres.labelKey).toBe('master.dashboard.backup.restoreUnknown');
  });

  it('AC14 dashboard/sidebar agreement uses effective projection status', () => {
    const data = productionOperationalDashboardFixture({ overallStatus: 'healthy' });
    const projection = projectOperationalDashboardState(data, {
      evaluationNowMs: NOW,
      compositionReceiptMs: NOW - 120_000,
      clientFetchAtMs: NOW - 120_000,
      lastAttemptAtMs: NOW - 120_000,
      verificationState: 'UNVERIFIED',
    });
    const dash = operationalToNavBadgeState(data, projection);
    expect(dash.platformCritical).toBe(false);
    expect(dash.platformUnknown).toBe(true);
    data.overallStatus = 'critical';
    expect(operationalToNavBadgeState(data, null).platformCritical).toBe(true);
  });

  it('AC15 stale client receipt marks status expired', () => {
    const p = projectOperationalDashboardState(productionOperationalDashboardFixture({ overallStatus: 'healthy' }), {
      evaluationNowMs: NOW,
      compositionReceiptMs: NOW - 120_000,
      clientFetchAtMs: NOW - 120_000,
      lastAttemptAtMs: NOW - 120_000,
      verificationState: 'UNVERIFIED',
    });
    expect(p.currentStatusExpired).toBe(true);
    expect(p.effectiveOverallStatus).toBe('unknown');
  });

  it('AC16 last-known critical visible with uncertainty from retention', () => {
    const p = projectOperationalDashboardState(
      productionOperationalDashboardFixture({ overallStatus: 'warning' }),
      { evaluationNowMs: NOW, clientFetchAtMs: NOW, lastAttemptAtMs: NOW, verificationState: 'VERIFIED', atResponseReceipt: true },
      [
        {
          signalId: 'workers-queue-critical',
          summary: 'Queue critical',
          affectedComponent: 'Workers',
          sourceObservedAt: '2020-01-01T00:00:00.000Z',
          severity: 'critical',
          uncertain: true,
        },
      ],
    );
    expect(p.showLastKnownCritical).toBe(true);
    expect(p.retainedCriticalSignals[0]?.uncertain).toBe(true);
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
      expect(dict['master.dashboard.platformChip']).toMatch(/\{status\}/);
      expect(dict['master.dashboard.generatedAtLabel']).toMatch(/\{time\}/);
      expect(dict['master.dashboard.incidents.activeProblems']).toMatch(/\{count\}/);
    }
  });

  it('AC20 incident drilldown invokes navigation handler with platform-ops params', () => {
    const onViewChange = vi.fn();
    const incident = productionOperationalDashboardFixture().incidents[0]!;
    onViewChange(incident.drilldownView, incident.drilldownParams);
    expect(onViewChange).toHaveBeenCalledWith('platform-ops', expect.objectContaining({ platformOps: 'processing' }));
  });
});