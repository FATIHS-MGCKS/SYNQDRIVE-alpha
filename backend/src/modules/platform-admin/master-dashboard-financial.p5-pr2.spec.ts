import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';
import { join } from 'path';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';
import { MasterDashboardFinancialSectionReader } from './master-dashboard-read-model/financial/master-dashboard-financial-section.reader';
import { BILLING_DASHBOARD_KPI_PORT } from './master-dashboard-read-model/ports/billing-dashboard-kpi.port';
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

describe('Master Dashboard P5-PR2 financial read DTO', () => {
  const schema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/financial.schema.json',
  );
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateFinancial = ajv.compile(schema as object);

  it('P5-FIN-01/02: maps contracted MRR + invoiced recurring (separate stripeEnvironment)', async () => {
    const port: BillingDashboardKpiPort = {
      getContractedMrr: jest.fn().mockResolvedValue({
        ok: true,
        value: {
          minorUnits: 100,
          currency: 'EUR',
          stripeEnvironment: 'LIVE',
          commercialScope: 'COMMERCIAL',
        },
      }),
      getInvoicedRecurring: jest.fn().mockResolvedValue({
        ok: true,
        value: {
          minorUnits: 200,
          currency: 'EUR',
          stripeEnvironment: 'TEST',
          commercialScope: 'COMMERCIAL',
          invoiceCount: 3,
        },
      }),
      getUsageEstimate: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 0, currency: 'EUR', confidence: 'UNKNOWN' },
      }),
      getCollectedCash: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 0, currency: 'EUR' },
      }),
      getReceivables: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 0, currency: 'EUR' },
      }),
      getReconciliationDriftCount: jest.fn().mockResolvedValue({
        ok: true,
        value: { driftCount: 0 },
      }),
      getCommercialClassification: jest.fn().mockResolvedValue({ ok: true, value: 'COMMERCIAL' }),
      getProductAttribution: jest.fn().mockResolvedValue({ ok: true, value: [] }),
      getBillingIncidentProjection: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    };

    const composer = buildComposer(port);
    const envelope = await composer.composeEnvelope({
      correlationId: 'p5-fin-unit',
      now: new Date('2026-12-15T12:00:00.000Z'),
    });

    expect(envelope.sections.billing_snapshot?.availability).toBe('READY');
    const payload = envelope.sections.billing_snapshot?.payload as Record<string, unknown>;
    expect(payload.contractedMrr).toMatchObject({
      minorUnits: 100,
      currency: 'EUR',
      stripeEnvironment: 'LIVE',
      displayState: 'READY',
    });
    expect(payload.invoicedRecurring).toMatchObject({
      minorUnits: 200,
      currency: 'EUR',
      stripeEnvironment: 'TEST',
      invoiceCount: 3,
      displayState: 'READY',
    });
    expect((payload.contractedMrr as { stripeEnvironment: string }).stripeEnvironment).not.toBe(
      (payload.invoicedRecurring as { stripeEnvironment: string }).stripeEnvironment,
    );

    expect(validateFinancial(payload)).toBe(true);
  });

  it('fail-closed BLOCKED_EXTERNAL when billing port blocked', async () => {
    const port: BillingDashboardKpiPort = {
      getContractedMrr: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getInvoicedRecurring: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getUsageEstimate: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getCollectedCash: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getReceivables: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getReconciliationDriftCount: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getCommercialClassification: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
      getProductAttribution: jest.fn().mockResolvedValue({ ok: true, value: [] }),
      getBillingIncidentProjection: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    };
    const composer = buildComposer(port);
    const envelope = await composer.composeEnvelope({
      correlationId: 'p5-fin-blocked',
      now: new Date('2026-12-15T12:00:00.000Z'),
    });
    expect(envelope.sections.billing_snapshot).toEqual({
      availability: 'BLOCKED_EXTERNAL',
      payload: null,
      cacheGeneration: 0,
    });
  });

  it('P5 currency display fail-closed hides unsupported currency', async () => {
    const port: BillingDashboardKpiPort = {
      getContractedMrr: jest.fn().mockResolvedValue({
        ok: true,
        value: {
          minorUnits: 50,
          currency: 'not-a-currency',
          stripeEnvironment: 'LIVE',
          commercialScope: 'COMMERCIAL',
        },
      }),
      getInvoicedRecurring: jest.fn().mockResolvedValue({
        ok: true,
        value: {
          minorUnits: 1,
          currency: 'EUR',
          stripeEnvironment: 'LIVE',
          commercialScope: 'COMMERCIAL',
          invoiceCount: 1,
        },
      }),
      getUsageEstimate: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 0, currency: 'EUR', confidence: 'HIGH' },
      }),
      getCollectedCash: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 0, currency: 'EUR' },
      }),
      getReceivables: jest.fn().mockResolvedValue({
        ok: true,
        value: { minorUnits: 0, currency: 'EUR' },
      }),
      getReconciliationDriftCount: jest.fn().mockResolvedValue({
        ok: true,
        value: { driftCount: 0 },
      }),
      getCommercialClassification: jest.fn().mockResolvedValue({ ok: true, value: 'COMMERCIAL' }),
      getProductAttribution: jest.fn().mockResolvedValue({ ok: true, value: [] }),
      getBillingIncidentProjection: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    };

    const reader = new MasterDashboardFinancialSectionReader(port);
    const result = await reader.readBillingSnapshotSection({
      evaluationNow: new Date('2026-12-15T12:00:00.000Z'),
    });
    expect(result.availability).toBe('READY');
    expect(result.payload?.contractedMrr.displayState).toBe('HIDDEN_UNSUPPORTED_CURRENCY');
    expect(result.payload?.contractedMrr.currency).toBeNull();
  });

  it('runs verify-billing-dashboard-kpi-gate.sh (P5-GATE-01 regression)', () => {
    const { execSync } = require('child_process') as typeof import('child_process');
    const out = execSync('bash scripts/ci/verify-billing-dashboard-kpi-gate.sh', {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    expect(out).toContain('PASS');
  });
});