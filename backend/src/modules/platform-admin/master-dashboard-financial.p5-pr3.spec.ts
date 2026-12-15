import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';
import { join } from 'path';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';
import { MasterDashboardFinancialSectionReader } from './master-dashboard-read-model/financial/master-dashboard-financial-section.reader';
import type { BillingDashboardKpiPort } from './master-dashboard-read-model/ports/billing-dashboard-kpi.port';
import { billingKpiBlockedExternal } from './master-dashboard-read-model/ports/billing-dashboard-kpi.types';
import { masterDashboardActionCenterReaderMock } from './testing/master-dashboard-action-center-reader.mock';
import { masterDashboardProcessingReaderMock } from './testing/master-dashboard-processing-reader.mock';
import { masterDashboardResilienceReaderMock } from './testing/master-dashboard-resilience-reader.mock';

const repoRoot = join(process.cwd(), '..');

function readJson(relativeFromRepoRoot: string): unknown {
  return JSON.parse(readFileSync(join(repoRoot, relativeFromRepoRoot), 'utf8')) as unknown;
}

function buildComposer(billingPort: BillingDashboardKpiPort) {
  const reader = { readTechnicalConnectivitySection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0', signals: [] }) };
  const executiveReader = {
    readExecutiveSection: jest.fn().mockResolvedValue({
      contractVersion: '1.0.0',
      kpis: {
        activeOrganizations: { value: 0, unknownCount: false },
        orgsNeedingAttention: { count: 0, items: [], queryFailed: false },
      },
    }),
  };
  const organizationsReader = {
    readOrganizationsSection: jest.fn().mockResolvedValue({
      contractVersion: '1.0.0',
      lifecycle: {
        total: { value: 0, unknownCount: false },
        active: { value: 0, unknownCount: false },
        pending: { value: 0, unknownCount: false },
        suspended: { value: 0, unknownCount: false },
        archived: { value: 0, unknownCount: false },
      },
      attention: { count: 0, items: [], queryFailed: false },
      platformUsers: { value: 0, unknownCount: false },
      membershipsAndInvites: {
        memberships: { value: 0, unknownCount: false },
        pendingInvites: { value: 0, unknownCount: false },
        notApplicable: false,
      },
    }),
  };
  const identitiesReader = {
    readIdentitiesSection: jest.fn().mockResolvedValue({
      contractVersion: '1.0.0',
      uniquePlatformUsers: { value: 0, unknownCount: false },
      membershipsVsInvites: {
        memberships: { value: 0, unknownCount: false },
        pendingInvites: { value: 0, unknownCount: false },
        notApplicable: false,
      },
    }),
  };
  const fleetReader = {
    readFleetSection: jest.fn().mockResolvedValue({
      contractVersion: '1.0.0',
      activeFleet: {
        active: { value: 0, unknownCount: false },
        total: { value: 0, unknownCount: false },
      },
      telemetryReadiness: {
        readyCount: 0,
        expectedTotal: 0,
        unknownDenominator: 'KNOWN',
        queryFailed: false,
      },
    }),
  };
  const financialReader = new MasterDashboardFinancialSectionReader(billingPort);
  return new MasterDashboardReadModelComposer(
    reader as any,
    executiveReader as any,
    organizationsReader as any,
    identitiesReader as any,
    fleetReader as any,
    financialReader,
    masterDashboardActionCenterReaderMock() as any,
    masterDashboardProcessingReaderMock() as any,
    masterDashboardResilienceReaderMock() as any,
  );
}

function readyMoney(overrides: Partial<{ minorUnits: number; currency: string; stripeEnvironment: string }> = {}) {
  return {
    ok: true as const,
    value: {
      minorUnits: 100,
      currency: 'EUR',
      stripeEnvironment: 'LIVE',
      commercialScope: 'COMMERCIAL',
      ...overrides,
    },
  };
}

describe('Master Dashboard P5-PR3 cash + receivables + usage', () => {
  const schema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/financial.schema.json',
  );
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateFinancial = ajv.compile(schema as object);

  it('P5-FIN-03/04/05 + P5-KPI-08: maps usage, cash, receivables, reconciliation drift', async () => {
    const port: BillingDashboardKpiPort = {
      getContractedMrr: jest.fn().mockResolvedValue(readyMoney({ minorUnits: 1 })),
      getInvoicedRecurring: jest.fn().mockResolvedValue({
        ok: true,
        value: {
          minorUnits: 2,
          currency: 'EUR',
          stripeEnvironment: 'LIVE',
          commercialScope: 'COMMERCIAL',
          invoiceCount: 1,
        },
      }),
      getUsageEstimate: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 300, currency: 'EUR', confidence: 'LOW' },
      }),
      getCollectedCash: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 400, currency: 'EUR' },
      }),
      getReceivables: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 500, currency: 'EUR' },
      }),
      getReconciliationDriftCount: jest.fn().mockResolvedValue({
        ok: true,
        value: { driftCount: 2 },
      }),
      getCommercialClassification: jest.fn().mockResolvedValue({ ok: true, value: 'COMMERCIAL' }),
      getProductAttribution: jest.fn().mockResolvedValue({ ok: true, value: [] }),
      getBillingIncidentProjection: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    };

    const composer = buildComposer(port);
    const envelope = await composer.composeEnvelope({
      correlationId: 'p5-fin-pr3',
      now: new Date('2026-12-15T12:00:00.000Z'),
    });

    expect(envelope.sections.billing_snapshot?.availability).toBe('READY');
    const payload = envelope.sections.billing_snapshot?.payload as Record<string, unknown>;
    expect(payload.usageEstimate).toMatchObject({
      minorUnits: 300,
      currency: 'EUR',
      confidence: 'LOW',
      displayState: 'READY',
    });
    expect(payload.collectedCash).toMatchObject({
      minorUnits: 400,
      currency: 'EUR',
      displayState: 'READY',
    });
    expect(payload.receivables).toMatchObject({
      minorUnits: 500,
      currency: 'EUR',
      displayState: 'READY',
    });
    expect(payload.reconciliationDrift).toMatchObject({
      driftCount: 2,
      displayState: 'READY',
    });
    expect(payload.asOf).toBe('2026-12-15T12:00:00.000Z');
    expect(validateFinancial(payload)).toBe(true);
  });

  it('fail-closed BLOCKED_EXTERNAL when all billing KPIs blocked', async () => {
    const port: BillingDashboardKpiPort = {
      getContractedMrr: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getInvoicedRecurring: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getUsageEstimate: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getCollectedCash: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getReceivables: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getReconciliationDriftCount: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getCommercialClassification: jest.fn().mockResolvedValue({ ok: true, value: 'COMMERCIAL' }),
      getProductAttribution: jest.fn().mockResolvedValue({ ok: true, value: [] }),
      getBillingIncidentProjection: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    };
    const reader = new MasterDashboardFinancialSectionReader(port);
    const result = await reader.readBillingSnapshotSection({
      evaluationNow: new Date('2026-12-15T12:00:00.000Z'),
    });
    expect(result).toEqual({ availability: 'BLOCKED_EXTERNAL', payload: null });
  });

  it('runs verify-billing-dashboard-kpi-gate.sh after port contract amendment (P5-GATE-01)', () => {
    const { execSync } = require('child_process') as typeof import('child_process');
    const out = execSync('bash scripts/ci/verify-billing-dashboard-kpi-gate.sh', {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    expect(out).toContain('PASS');
  });
});