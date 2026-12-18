import { masterDashboardV2EnvelopeExecutiveReadyFixture } from '../executive/master-dashboard-v2-executive.fixture';
import type { MasterDashboardV2ReadModelEnvelope } from '../executive/master-dashboard-v2-executive.types';
import type { MasterDashboardV2ActionCenterSectionPayload } from './master-dashboard-v2-action-center.types';

export function masterDashboardV2ActionCenterPayloadFixture(
  overrides?: Partial<MasterDashboardV2ActionCenterSectionPayload>,
): MasterDashboardV2ActionCenterSectionPayload {
  return {
    contractVersion: '1.1.0',
    asOf: '2026-12-15T12:00:00.000Z',
    summary: {
      totalCount: 2,
      criticalCount: 1,
      warningCount: 1,
      technicalAttentionPeak: 'critical',
      channelRollup: {
        TECHNICAL: { criticalCount: 1, warningCount: 0 },
        COMMERCIAL: { criticalCount: 0, warningCount: 0 },
        ORGANIZATION: { criticalCount: 0, warningCount: 1 },
      },
    },
    items: [
      {
        sourceId: 'technical:6:queue-critical',
        channel: 'TECHNICAL',
        severity: 'critical',
        summary: '2 Queue(s) critical · 4 failed jobs',
        affectedComponent: 'Workers',
        evaluatedAt: '2026-12-15T12:00:00.000Z',
        onsetAuthoritative: false,
        drilldownView: 'platform-ops',
        drilldownParams: {
          platformOps: 'processing',
          platformOpsTab: 'queues',
        },
      },
      {
        sourceId: 'organization:attention:org_fixture_1',
        channel: 'ORGANIZATION',
        severity: 'warning',
        summary: 'PAST_DUE',
        affectedComponent: 'Organization',
        organizationId: 'org_fixture_1',
        organizationName: 'Fixture Org GmbH',
        evaluatedAt: '2026-12-15T12:00:00.000Z',
        onsetAuthoritative: false,
        drilldownView: 'organizations',
        drilldownParams: {
          organizationId: 'org_fixture_1',
        },
      },
    ],
    truncated: false,
    listComplete: true,
    ...overrides,
  };
}

export function masterDashboardV2EnvelopeActionCenterReadyFixture(
  payload = masterDashboardV2ActionCenterPayloadFixture(),
): MasterDashboardV2ReadModelEnvelope {
  const base = masterDashboardV2EnvelopeExecutiveReadyFixture();
  return {
    ...base,
    sections: {
      ...base.sections,
      action_center: {
        availability: 'READY',
        payload,
      },
    },
  };
}