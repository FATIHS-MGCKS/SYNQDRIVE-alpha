import { readFileSync } from 'fs';
import { join } from 'path';
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { ConfigService } from '@nestjs/config';
import { getOperationalSignalRow } from '../../synq/platform-operational-status/operational-signal-row-registry';
import { MasterDashboardResilienceSectionReader } from './master-dashboard-read-model/resilience/master-dashboard-resilience-section.reader';
import { PlatformOpsAlertmanagerService } from './platform-ops-alertmanager.service';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';
import { masterDashboardActionCenterReaderMock } from './testing/master-dashboard-action-center-reader.mock';
import { masterDashboardProcessingReaderMock } from './testing/master-dashboard-processing-reader.mock';

const repoRoot = join(process.cwd(), '..');
const EVAL_AT = new Date('2026-12-15T12:00:00.000Z');

function readJson(rel: string): unknown {
  return JSON.parse(readFileSync(join(repoRoot, rel), 'utf8'));
}

describe('Master Dashboard P6-PR5 backup / recoverability', () => {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  const validateResilience = ajv.compile(
    readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/sections/resilience.schema.json',
    ) as object,
  );

  it('P6-BAK-01: offsite + restore signals UNKNOWN without JSON source (no fabrication)', async () => {
    const config = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService;
    const alertmanager = {
      getSummary: jest.fn().mockResolvedValue({
        generatedAt: EVAL_AT.toISOString(),
        available: false,
        firingCritical: 0,
        firingWarning: 0,
        pending: 0,
        silenced: 0,
        lastNotificationAt: null,
        source: 'unavailable',
      }),
    } as unknown as PlatformOpsAlertmanagerService;
    const reader = new MasterDashboardResilienceSectionReader(config, alertmanager);
    const section = await reader.readResilienceSection({ evaluationNow: EVAL_AT });
    const offsite = section.signals.find((s) => s.rowId === 18);
    const restore = section.signals.find((s) => s.rowId === 19);
    expect(offsite?.state).toBe('UNKNOWN');
    expect(restore?.state).toBe('UNKNOWN');
    expect(section.presentation.source).toBe('none');
  });

  it('P6-BAK-02: exposes PAD-CON-003 backup threshold policy on local backup row', async () => {
    const jsonPath = join(repoRoot, 'backend/scripts/test/fixtures/resilience/resilience-status.p6-pr5.json');
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'SYNQDRIVE_RESILIENCE_STATUS_JSON') return jsonPath;
        return undefined;
      }),
    } as unknown as ConfigService;
    const alertmanager = {
      getSummary: jest.fn().mockResolvedValue({
        generatedAt: EVAL_AT.toISOString(),
        available: true,
        firingCritical: 0,
        firingWarning: 0,
        pending: 0,
        silenced: 0,
        lastNotificationAt: null,
        source: 'alertmanager',
      }),
    } as unknown as PlatformOpsAlertmanagerService;
    const reader = new MasterDashboardResilienceSectionReader(config, alertmanager);
    const section = await reader.readResilienceSection({ evaluationNow: EVAL_AT });
    expect(section.backupThresholdPolicy.alignmentDisposition).toBe('PAD-CON-003_OPEN');
    const local = section.signals.find((s) => s.rowId === 17);
    expect(local?.details?.backupThresholdPolicy).toMatchObject({
      alertRuleStaleHours: 48,
      codeOkMaxAgeHours: 26,
    });
    expect(validateResilience(section)).toBe(true);
  });

  it('P6-ACT-02 / P3-SIG-16: notifications row 16 bound to introducing PR', () => {
    const row = getOperationalSignalRow(16);
    expect(row?.introducingPr).toBe('P6-PR5');
    expect(row?.primaryAcceptanceIds).toContain('P6-ACT-02');
  });

  it('composer exposes resilience section READY with contract fixture', async () => {
    const fixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/resilience.section.v1.json',
    );
    const resilienceReader = {
      readResilienceSection: jest.fn().mockResolvedValue(fixture),
    };
    const reader = {
      readTechnicalConnectivitySection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0', signals: [] }),
    };
    const composer = new MasterDashboardReadModelComposer(
      reader as any,
      { readExecutiveSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0', kpis: {} }) } as any,
      { readOrganizationsSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0' }) } as any,
      { readIdentitiesSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0' }) } as any,
      { readFleetSection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0' }) } as any,
      {
        readBillingSnapshotSection: jest.fn().mockResolvedValue({ availability: 'BLOCKED_EXTERNAL', payload: null }),
      } as any,
      masterDashboardActionCenterReaderMock() as any,
      masterDashboardProcessingReaderMock() as any,
      resilienceReader as any,
    );
    const envelope = await composer.composeEnvelope({
      correlationId: 'p6-pr5-envelope',
      now: EVAL_AT,
    });
    expect(envelope.sections.resilience?.availability).toBe('READY');
    expect(validateResilience(envelope.sections.resilience?.payload)).toBe(true);
  });
});