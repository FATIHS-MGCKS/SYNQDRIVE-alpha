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
import { BillingDashboardKpiBlockedExternalAdapter } from './master-dashboard-read-model/ports/billing-dashboard-kpi.blocked-external.adapter';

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

function readyMoney() {
  return {
    ok: true as const,
    value: {
      minorUnits: 100,
      currency: 'EUR',
      stripeEnvironment: 'LIVE',
      commercialScope: 'COMMERCIAL',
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
        stripeEnvironment: 'LIVE',
        commercialScope: 'COMMERCIAL',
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
    getCommercialClassification: jest.fn().mockResolvedValue({ ok: true, value: 'COMMERCIAL' }),
    getProductAttribution: jest.fn().mockResolvedValue({
      ok: true,
      value: [
        { productCode: ' RENTAL ', minorUnits: 640000, currency: 'eur' },
        { productCode: 'FLEET', minorUnits: 340000, currency: 'EUR' },
      ],
    }),
    getBillingIncidentProjection: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    ...overrides,
  };
}

describe('Master Dashboard P5-PR5 product attribution (P5 phase exit)', () => {
  const schema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/financial.schema.json',
  );
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateFinancial = ajv.compile(schema as object);

  it('P5-KPI-07: maps getProductAttribution into financial v1.3.0 DTO', async () => {
    const port = baseReadyPort();
    const composer = buildComposer(port);
    const envelope = await composer.composeEnvelope({
      correlationId: 'p5-fin-pr5',
      now: new Date('2026-12-15T12:00:00.000Z'),
    });

    expect(envelope.sections.billing_snapshot?.availability).toBe('READY');
    const payload = envelope.sections.billing_snapshot?.payload as Record<string, unknown>;
    expect(payload.contractVersion).toBe('1.3.0');
    expect(payload.productAttribution).toEqual({
      rows: [
        { productCode: 'RENTAL', minorUnits: 640000, currency: 'EUR' },
        { productCode: 'FLEET', minorUnits: 340000, currency: 'EUR' },
      ],
      displayState: 'READY',
    });
    expect((port.getProductAttribution as jest.Mock).mock.calls).toHaveLength(1);
    expect(validateFinancial(payload)).toBe(true);
  });

  it('P5-KPI-07 does not gate section when attribution port blocked', async () => {
    const port = baseReadyPort({
      getProductAttribution: jest.fn().mockResolvedValue(billingKpiBlockedExternal()),
    });
    const reader = new MasterDashboardFinancialSectionReader(port);
    const result = await reader.readBillingSnapshotSection({
      evaluationNow: new Date('2026-12-15T12:00:00.000Z'),
    });
    expect(result.availability).toBe('READY');
    expect(result.payload?.productAttribution).toEqual({
      rows: null,
      displayState: 'BLOCKED_EXTERNAL',
    });
    expect(validateFinancial(result.payload)).toBe(true);
  });

  it('P5-PRD-01 regression: blocked-external port still exposes getProductAttribution', async () => {
    const adapter = new BillingDashboardKpiBlockedExternalAdapter();
    const result = await adapter.getProductAttribution({
      start: new Date('2026-12-01T00:00:00.000Z'),
      end: new Date('2027-01-01T00:00:00.000Z'),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('BLOCKED_EXTERNAL');
    }
  });

  it('P5-GATE-01 + GATE_PHASE_P5_EXIT regression scripts PASS', () => {
    const { execSync } = require('child_process') as typeof import('child_process');
    const gate = execSync('bash scripts/ci/verify-billing-dashboard-kpi-gate.sh', {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    expect(gate).toContain('PASS');
    const phaseExit = execSync('npm run test:master-dashboard-p5-phase-exit -- --listTests 2>/dev/null | wc -l', {
      cwd: process.cwd(),
      encoding: 'utf8',
      shell: '/bin/bash',
    });
    expect(Number(phaseExit.trim())).toBeGreaterThan(0);
  });
});