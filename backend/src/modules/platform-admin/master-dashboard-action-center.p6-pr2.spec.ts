import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import { MasterDashboardActionCenterSectionReader } from './master-dashboard-read-model/action-center/master-dashboard-action-center-section.reader';
import { DASHBOARD_INCIDENT_SOURCE_IDS } from '../../synq/platform-operational-status/dashboard-incident-identity';
import {
  aggregateMasterDashboardActionCenter,
  channelForIncidentComponent,
} from './master-dashboard-read-model/action-center/master-dashboard-action-center-aggregation.util';
import { buildDashboardIncidents } from '../../synq/platform-operational-status/platform-operational-dashboard-projection';
import { billingKpiBlockedExternal } from './master-dashboard-read-model/ports/billing-dashboard-kpi.types';

const repoRoot = join(process.cwd(), '..');
const EVAL_AT = '2026-12-15T12:00:00.000Z';

function readJson(relativeFromRepoRoot: string): unknown {
  return JSON.parse(readFileSync(join(repoRoot, relativeFromRepoRoot), 'utf8')) as unknown;
}

const resilienceUnknown = {
  generatedAt: EVAL_AT,
  overall: 'unknown' as const,
  postgres: { lastSuccessAt: null, status: 'unknown' as const },
  clickhouse: { lastSuccessAt: null, status: 'unknown' as const },
  offsite: { lastSyncAt: null, status: 'unknown' as const },
  restoreValidation: { lastRunAt: null, status: 'unknown' as const },
  source: 'none' as const,
};

describe('Master Dashboard P6-PR2 commercial vs technical separation', () => {
  const actionCenterSchema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/action-center.schema.json',
  );
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateActionCenter = ajv.compile(actionCenterSchema as object);

  it('P3-SIG-14: Billing and Stripe incidents map to COMMERCIAL channel', () => {
    expect(channelForIncidentComponent('Billing')).toBe('COMMERCIAL');
    expect(channelForIncidentComponent('Stripe')).toBe('COMMERCIAL');
    expect(channelForIncidentComponent('Workers')).toBe('TECHNICAL');
  });

  it('P3-SIG-15 / P6-SEP-02: billing port projection yields COMMERCIAL rollup counts', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: null,
      billing: {
        failedPayments: 2,
        reconciliationDrifts: 1,
        pastDueSubscriptions: 0,
        stripeSyncErrors: 0,
        missingPaymentMethods: 0,
      },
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
    expect(validateActionCenter(payload)).toBe(true);
    expect(payload.contractVersion).toBe('1.1.0');
    expect(payload.summary.channelRollup.COMMERCIAL.warningCount).toBeGreaterThanOrEqual(1);
    expect(payload.summary.channelRollup.COMMERCIAL.criticalCount).toBeGreaterThanOrEqual(1);
    expect(payload.items.every((i) => i.channel === 'COMMERCIAL' || i.channel === 'TECHNICAL')).toBe(true);
    expect(payload.items.filter((i) => i.channel === 'COMMERCIAL').length).toBeGreaterThan(0);
  });

  it('P6-SEP-01: commercial-only incidents keep technicalAttentionPeak none', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: null,
      billing: {
        failedPayments: 3,
        reconciliationDrifts: 0,
        pastDueSubscriptions: 1,
        stripeSyncErrors: 0,
        missingPaymentMethods: 0,
      },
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
    expect(payload.summary.technicalAttentionPeak).toBe('none');
    expect(payload.summary.criticalCount + payload.summary.warningCount).toBeGreaterThan(0);
  });

  it('P6-SEP-03: BLOCKED_EXTERNAL billing port omits commercial incidents; technical preserved', async () => {
    const prisma = {
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const queueMonitoring = {
      getMonitoringSnapshot: jest.fn().mockResolvedValue({
        availability: 'observed',
        observedAt: EVAL_AT,
        scope: 'platform',
        queues: [
          {
            queue: 'telemetry',
            waiting: 0,
            active: 0,
            delayed: 0,
            failed: 2,
            completed: 0,
            paused: 0,
            status: 'critical',
            observation: 'observed',
          },
        ],
      }),
    };
    const billingKpiPort = {
      getBillingIncidentProjection: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    };
    const config = { get: jest.fn().mockReturnValue(undefined) } as unknown as ConfigService;

    const reader = new MasterDashboardActionCenterSectionReader(
      prisma as any,
      queueMonitoring as any,
      config,
      billingKpiPort as any,
    );
    const payload = await reader.readActionCenterSection({
      evaluationNow: new Date(EVAL_AT),
    });
    expect(billingKpiPort.getBillingIncidentProjection).toHaveBeenCalled();
    expect(payload.items.some((i) => i.channel === 'COMMERCIAL')).toBe(false);
    expect(payload.items.some((i) => i.sourceId === DASHBOARD_INCIDENT_SOURCE_IDS.workersQueueCritical)).toBe(true);
    expect(payload.summary.technicalAttentionPeak).toBe('critical');
    expect(validateActionCenter(payload)).toBe(true);
  });

  it('P6-SEP-02: reader wires billing port into buildDashboardIncidents', async () => {
    const prisma = {
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const queueMonitoring = {
      getMonitoringSnapshot: jest.fn().mockResolvedValue({
        availability: 'unavailable',
        observedAt: EVAL_AT,
        scope: 'platform',
        queues: [],
      }),
    };
    const billingKpiPort = {
      getBillingIncidentProjection: jest.fn().mockResolvedValue({
        ok: true,
        value: {
          failedPayments: 1,
          reconciliationDrifts: 0,
          pastDueSubscriptions: 0,
          stripeSyncErrors: 0,
          missingPaymentMethods: 0,
        },
      }),
    };
    const config = { get: jest.fn().mockReturnValue(undefined) } as unknown as ConfigService;

    const reader = new MasterDashboardActionCenterSectionReader(
      prisma as any,
      queueMonitoring as any,
      config,
      billingKpiPort as any,
    );
    const payload = await reader.readActionCenterSection({
      evaluationNow: new Date(EVAL_AT),
    });
    expect(payload.items.some((i) => i.sourceId === DASHBOARD_INCIDENT_SOURCE_IDS.billingFailedPayments)).toBe(true);
    expect(payload.items.find((i) => i.sourceId === DASHBOARD_INCIDENT_SOURCE_IDS.billingFailedPayments)?.channel).toBe(
      'COMMERCIAL',
    );
    expect(validateActionCenter(payload)).toBe(true);
  });
});