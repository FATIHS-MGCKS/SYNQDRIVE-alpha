import type { MasterDashboardOperationalDto } from '../src/master/dashboard/types';
import { productionOperationalDashboardFixture } from '../src/master/dashboard/master-dashboard-fixtures';

const GEN = '2026-11-30T10:00:00.000Z';

export type P2aScenarioId =
  | 'E01'
  | 'E02'
  | 'E03'
  | 'E04'
  | 'E05'
  | 'E06'
  | 'E07'
  | 'E08'
  | 'E09'
  | 'E10'
  | 'E11'
  | 'E12'
  | 'E13'
  | 'E14'
  | 'E15'
  | 'E16';

export function p2aScenarioFixture(id: P2aScenarioId): MasterDashboardOperationalDto {
  const base = productionOperationalDashboardFixture({ generatedAt: GEN });
  switch (id) {
    case 'E01':
      return productionOperationalDashboardFixture({
        generatedAt: GEN,
        overallStatus: 'healthy',
        incidentSummary: { count: 0, highestSeverity: null, affectedOrganizationCount: 0 },
        incidents: [],
        domainStatus: {
          runtime: 'ok',
          worker: 'ok',
          dimo: 'ok',
          billing: 'ok',
          backup: 'ok',
          support: 'ok',
        },
        platformHealth: {
          overallStatus: 'healthy',
          readiness: { status: 'ok', checks: { postgres: { status: 'ok' }, redis: { status: 'ok' } } },
          monitoring: { systemHealth: 'healthy', errorRatePercent: 0 },
          queueMonitoring: { availability: 'observed', observedAt: GEN, scope: 'platform' },
          queues: [{ queue: 'telemetry', status: 'ok', failed: 0, waiting: 0, observation: 'observed' }],
          statusEvaluation: {
            aggregate: 'HEALTHY',
            overall: 'healthy',
            coverage: 'COMPLETE',
            evaluatedAt: GEN,
          },
        } as MasterDashboardOperationalDto['platformHealth'],
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: GEN,
        },
        observations: {
          snapshotGeneratedAt: GEN,
          readinessObservedAt: GEN,
          queueObservedAt: GEN,
          readinessCollectedInComposition: true,
          clientMustNotTreatGeneratedAtAsSourceObservation: true,
        },
      });
    case 'E02':
      return { ...base, overallStatus: 'warning', incidentSummary: { count: 1, highestSeverity: 'warning', affectedOrganizationCount: 0 } };
    case 'E03':
      return { ...base, overallStatus: 'critical' };
    case 'E04':
      return productionOperationalDashboardFixture({
        overallStatus: 'unknown',
        incidentSummary: { count: 0, highestSeverity: null, affectedOrganizationCount: 0 },
        statusEvaluation: { aggregate: 'UNKNOWN', overall: 'unknown', coverage: 'UNKNOWN', evaluatedAt: GEN },
      });
    case 'E05':
      return productionOperationalDashboardFixture({
        overallStatus: 'unknown',
        statusEvaluation: { aggregate: 'UNKNOWN', overall: 'unknown', coverage: 'PARTIAL', evaluatedAt: GEN },
      });
    case 'E06':
      return productionOperationalDashboardFixture({
        overallStatus: 'healthy',
        statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy', coverage: 'COMPLETE', evaluatedAt: '2020-01-01T00:00:00.000Z' },
      });
    case 'E07':
      return productionOperationalDashboardFixture({
        overallStatus: 'critical',
        domainStatus: { runtime: 'ok', worker: 'critical', dimo: 'ok', billing: 'ok', backup: 'ok', support: 'ok' },
        platformHealth: {
          overallStatus: 'critical',
          queueMonitoring: { availability: 'unavailable' },
          queues: [{ queue: 'telemetry', status: 'unavailable', failed: 0, waiting: 0, observation: 'unavailable' }],
        } as MasterDashboardOperationalDto['platformHealth'],
      });
    case 'E08':
      return productionOperationalDashboardFixture({ billing: null, moduleErrors: { billing: 'timeout' } });
    case 'E09':
      return productionOperationalDashboardFixture({
        overallStatus: 'warning',
        billing: {
          ...base.billing!,
          failedPayments: 3,
          mrrIncomplete: false,
        },
      });
    case 'E10':
      return productionOperationalDashboardFixture({
        resilience: {
          generatedAt: GEN,
          overall: 'healthy',
          postgres: { lastSuccessAt: GEN, status: 'ok' },
          clickhouse: { lastSuccessAt: null, status: 'unknown' },
          offsite: { lastSyncAt: null, status: 'unknown' },
          restoreValidation: { lastRunAt: null, status: 'unknown' },
          source: 'json',
        },
        domainStatus: { ...base.domainStatus, backup: 'unknown' },
      });
    case 'E11':
      return base;
    case 'E12':
      return productionOperationalDashboardFixture({
        overallStatus: 'warning',
        statusEvaluation: { aggregate: 'DEGRADED', overall: 'warning', coverage: 'PARTIAL', evaluatedAt: GEN },
        incidents: [
          {
            id: 'incident:source:workers-queue-critical',
            severity: 'critical',
            summary: 'Queue critical',
            affectedComponent: 'Workers',
            impact: '',
            firstSeen: GEN,
            lastSeen: GEN,
            organizationIds: [],
            organizationNames: [],
            drilldownView: 'platform-ops',
            onsetAuthoritative: true,
          },
        ],
      });
    case 'E13':
      return productionOperationalDashboardFixture({
        overallStatus: 'unknown',
        incidentSummary: { count: 1, highestSeverity: 'critical', affectedOrganizationCount: 0 },
        incidents: [
          {
            id: 'incident:source:workers-queue-critical',
            severity: 'critical',
            summary: 'Queue monitoring critical',
            affectedComponent: 'Workers',
            impact: 'Processing',
            firstSeen: '2020-01-01T00:00:00.000Z',
            lastSeen: '2020-01-01T00:00:00.000Z',
            organizationIds: [],
            organizationNames: [],
            drilldownView: 'platform-ops',
            drilldownParams: { platformOps: 'processing' },
            onsetAuthoritative: true,
          },
        ],
        statusEvaluation: {
          aggregate: 'UNKNOWN',
          overall: 'unknown',
          coverage: 'INCOMPLETE',
          evaluatedAt: GEN,
        },
        platformHealth: {
          overallStatus: 'critical',
          queueMonitoring: { availability: 'unavailable' },
        } as MasterDashboardOperationalDto['platformHealth'],
      });
    case 'E14':
      return productionOperationalDashboardFixture({
        statusEvaluation: { aggregate: 'DEGRADED', overall: 'warning', coverage: 'PARTIAL', evaluatedAt: GEN },
        observations: {
          snapshotGeneratedAt: GEN,
          readinessObservedAt: '2020-01-01T00:00:00.000Z',
          queueObservedAt: GEN,
          readinessCollectedInComposition: true,
          clientMustNotTreatGeneratedAtAsSourceObservation: true,
        },
      } as Partial<MasterDashboardOperationalDto>);
    case 'E15':
      return productionOperationalDashboardFixture({
        platformHealth: {
          ...(base.platformHealth as object),
          queueMonitoring: { availability: 'partial', scope: 'replica' },
        } as MasterDashboardOperationalDto['platformHealth'],
      });
    case 'E16':
      return productionOperationalDashboardFixture({
        overallStatus: 'unknown',
        moduleErrors: { platformHealth: 'refresh failed' },
        platformHealth: null,
        lastKnownCritical: {
          summary: 'Last queue failure',
          affectedComponent: 'Workers',
          observedAt: '2026-11-29T08:00:00.000Z',
          uncertain: true,
        },
      });
    default:
      return base;
  }
}