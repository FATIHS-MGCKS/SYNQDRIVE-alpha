import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';
import { masterDashboardProcessingReaderMock } from './testing/master-dashboard-processing-reader.mock';
import { masterDashboardResilienceReaderMock } from './testing/master-dashboard-resilience-reader.mock';
import { MasterDashboardActionCenterSectionReader } from './master-dashboard-read-model/action-center/master-dashboard-action-center-section.reader';
import { DASHBOARD_INCIDENT_SOURCE_IDS } from '../../synq/platform-operational-status/dashboard-incident-identity';
const repoRoot = join(process.cwd(), '..');
const EVAL_AT = '2026-12-15T12:00:00.000Z';

function readJson(relativeFromRepoRoot: string): unknown {
  return JSON.parse(readFileSync(join(repoRoot, relativeFromRepoRoot), 'utf8')) as unknown;
}

describe('Master Dashboard P6-PR1 action center (P6-ACT-01)', () => {
  const actionCenterSchema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/action-center.schema.json',
  );
  const envelopeSchema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/envelope.schema.json',
  );
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateActionCenter = ajv.compile(actionCenterSchema as object);
  const validateEnvelope = ajv.compile(envelopeSchema as object);

  it('validates published action-center fixture against schema', () => {
    const fixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/action-center.section.v1.json',
    );
    const ok = validateActionCenter(fixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validateActionCenter.errors));
    }
    expect(ok).toBe(true);
  });

  it('composer exposes READY action_center slot with schema-valid payload', async () => {
    const reader = {
      readTechnicalConnectivitySection: jest.fn().mockResolvedValue({ contractVersion: '1.0.0', signals: [] }),
    };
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
    const financialReader = {
      readBillingSnapshotSection: jest.fn().mockResolvedValue({
        availability: 'BLOCKED_EXTERNAL',
        payload: null,
      }),
    };

    const actionFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/action-center.section.v1.json',
    );
    const actionCenterReader = {
      readActionCenterSection: jest.fn().mockResolvedValue(actionFixture),
    };

    const composer = new MasterDashboardReadModelComposer(
      reader as any,
      executiveReader as any,
      organizationsReader as any,
      identitiesReader as any,
      fleetReader as any,
      financialReader as any,
      actionCenterReader as any,
      masterDashboardProcessingReaderMock() as any,
      masterDashboardResilienceReaderMock() as any,
    );

    const envelope = await composer.composeEnvelope({
      correlationId: 'p6-act-01-envelope',
      now: new Date('2026-12-15T12:00:00.000Z'),
    });

    expect(envelope.sections.action_center?.availability).toBe('READY');
    const payloadOk = validateActionCenter(envelope.sections.action_center?.payload);
    if (!payloadOk) {
      throw new Error(ajv.errorsText(validateActionCenter.errors));
    }
    const envelopeOk = validateEnvelope(envelope);
    if (!envelopeOk) {
      throw new Error(ajv.errorsText(validateEnvelope.errors));
    }
  });

  it('reader integration maps queue critical incident without legacy dashboard service imports', async () => {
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
            failed: 4,
            completed: 0,
            paused: 0,
            status: 'critical',
            observation: 'observed',
          },
        ],
      }),
    };
    const config = { get: jest.fn().mockReturnValue(undefined) } as unknown as ConfigService;
    const billingKpiPort = {
      getBillingIncidentProjection: jest.fn().mockResolvedValue({
        ok: false,
        error: { code: 'BLOCKED_EXTERNAL', message: 'test stub' },
      }),
    };

    const reader = new MasterDashboardActionCenterSectionReader(
      prisma as any,
      queueMonitoring as any,
      config,
      billingKpiPort as any,
    );
    const payload = await reader.readActionCenterSection({
      evaluationNow: new Date(EVAL_AT),
    });
    expect(payload.items.some((i) => i.sourceId === DASHBOARD_INCIDENT_SOURCE_IDS.workersQueueCritical)).toBe(
      true,
    );
    expect(validateActionCenter(payload)).toBe(true);
  });
});