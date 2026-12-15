import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';
import { join } from 'path';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';
import { MasterDashboardFinancialSectionReader } from './master-dashboard-read-model/financial/master-dashboard-financial-section.reader';
import {
  MASTER_DASHBOARD_PLATFORM_BILLING_CONTEXT_ORG_ID,
} from './master-dashboard-read-model/financial/master-dashboard-financial-section.types';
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

function readyMoney(overrides: Partial<{ minorUnits: number; currency: string; stripeEnvironment: string; commercialScope: string }> = {}) {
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

function baseReadyPort(overrides: Partial<BillingDashboardKpiPort> = {}): BillingDashboardKpiPort {
  return {
    getContractedMrr: jest.fn().mockResolvedValue(readyMoney()),
    getInvoicedRecurring: jest.fn().mockResolvedValue({
      ok: true,
      value: {
        minorUnits: 80,
        currency: 'EUR',
        stripeEnvironment: 'TEST',
        commercialScope: 'SANDBOX',
        invoiceCount: 2,
      },
    }),
    getUsageEstimate: jest.fn().mockResolvedValue({
      ok: true,
      value: { minorUnits: 10, currency: 'EUR', confidence: 'MEDIUM' },
    }),
    getCollectedCash: jest.fn().mockResolvedValue({
      ok: true,
      value: { minorUnits: 50, currency: 'EUR' },
    }),
    getReceivables: jest.fn().mockResolvedValue({
      ok: true,
      value: { minorUnits: 5, currency: 'EUR' },
    }),
    getReconciliationDriftCount: jest.fn().mockResolvedValue({
      ok: true,
      value: { driftCount: 0 },
    }),
    getCommercialClassification: jest.fn().mockResolvedValue({ ok: true, value: 'INTERNAL' }),
    getProductAttribution: jest.fn().mockResolvedValue({ ok: true, value: [] }),
    getBillingIncidentProjection: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    ...overrides,
  };
}

describe('Master Dashboard P5-PR4 commercial + Stripe mode separation', () => {
  const schema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/financial.schema.json',
  );
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateFinancial = ajv.compile(schema as object);

  it('P5-FIN-06: normalizes commercialScope + platform commercialClassification (v1.3.0)', async () => {
    const port = baseReadyPort();
    const composer = buildComposer(port);
    const envelope = await composer.composeEnvelope({
      correlationId: 'p5-fin-pr4',
      now: new Date('2026-12-15T12:00:00.000Z'),
    });

    expect(envelope.sections.billing_snapshot?.availability).toBe('READY');
    const payload = envelope.sections.billing_snapshot?.payload as Record<string, unknown>;
    expect(payload.contractVersion).toBe('1.3.0');
    expect(payload.contractedMrr).toMatchObject({
      commercialScope: 'COMMERCIAL',
      stripeEnvironment: 'LIVE',
    });
    expect(payload.invoicedRecurring).toMatchObject({
      commercialScope: 'TEST',
      stripeEnvironment: 'TEST',
    });
    expect(payload.commercialClassification).toMatchObject({
      classification: 'INTERNAL',
      displayState: 'READY',
    });
    expect((port.getCommercialClassification as jest.Mock).mock.calls[0][0]).toBe(
      MASTER_DASHBOARD_PLATFORM_BILLING_CONTEXT_ORG_ID,
    );
    expect(validateFinancial(payload)).toBe(true);
  });

  it('P5-KPI-06 does not gate section when classification port blocked', async () => {
    const port = baseReadyPort({
      getCommercialClassification: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    });
    const reader = new MasterDashboardFinancialSectionReader(port);
    const result = await reader.readBillingSnapshotSection({
      evaluationNow: new Date('2026-12-15T12:00:00.000Z'),
    });
    expect(result.availability).toBe('READY');
    expect(result.payload?.commercialClassification).toEqual({
      classification: 'UNKNOWN',
      displayState: 'BLOCKED_EXTERNAL',
    });
    expect(validateFinancial(result.payload)).toBe(true);
  });

  it('P5-GATE-01 regression: verify-billing-dashboard-kpi-gate.sh PASS', () => {
    const { execSync } = require('child_process') as typeof import('child_process');
    const out = execSync('bash scripts/ci/verify-billing-dashboard-kpi-gate.sh', {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    expect(out).toContain('PASS');
  });
});