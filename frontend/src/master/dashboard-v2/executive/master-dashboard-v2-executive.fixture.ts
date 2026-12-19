import type {
  MasterDashboardV2ExecutiveSectionPayload,
  MasterDashboardV2ReadModelEnvelope,
} from './master-dashboard-v2-executive.types';

export function masterDashboardV2ExecutivePayloadFixture(
  overrides?: Partial<MasterDashboardV2ExecutiveSectionPayload['kpis']>,
): MasterDashboardV2ExecutiveSectionPayload {
  return {
    contractVersion: '1.0.0',
    kpis: {
      activeOrganizations: { value: 42, unknownCount: false },
      orgsNeedingAttention: {
        count: 2,
        items: [
          {
            organizationId: 'org-1',
            organizationName: 'Acme Fleet GmbH',
            reasons: ['PAST_DUE'],
            severity: 'warning',
          },
          {
            organizationId: 'org-2',
            organizationName: 'Beta Mobility AG',
            reasons: ['RECONCILIATION_DRIFT'],
            severity: 'critical',
          },
        ],
        queryFailed: false,
      },
      ...overrides,
    },
  };
}

export function masterDashboardV2EnvelopeExecutiveReadyFixture(
  payload = masterDashboardV2ExecutivePayloadFixture(),
): MasterDashboardV2ReadModelEnvelope {
  return {
    contractVersion: '1.0.0',
    generatedAt: '2026-12-18T12:00:00.000Z',
    correlationId: 'fixture-correlation',
    sections: {
      executive: {
        availability: 'READY',
        payload,
      },
    },
    observations: {},
  };
}