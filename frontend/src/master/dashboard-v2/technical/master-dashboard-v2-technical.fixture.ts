import type { MasterDashboardV2ReadModelEnvelope } from '../executive/master-dashboard-v2-executive.types';
import type { MasterDashboardV2TechnicalSectionPayload } from './master-dashboard-v2-technical.types';

export function masterDashboardV2TechnicalPayloadFixture(): MasterDashboardV2TechnicalSectionPayload {
  return {
    contractVersion: '1.0.0',
    signals: [
      {
        rowId: 1,
        signalKey: 'api_readiness',
        required: true,
        configured: true,
        sourceObservedAt: '2026-12-19T04:00:00.000Z',
        freshness: 'FRESH',
        state: 'HEALTHY',
      },
      {
        rowId: 6,
        signalKey: 'queue_counts',
        required: true,
        configured: true,
        sourceObservedAt: '2026-12-19T03:59:00.000Z',
        freshness: 'FRESH',
        state: 'DEGRADED',
      },
      {
        rowId: 13,
        signalKey: 'high_mobility',
        required: false,
        configured: false,
        sourceObservedAt: null,
        freshness: 'UNAVAILABLE',
        state: 'NOT_CONFIGURED',
        details: { externalGate: 'BLOCKED_EXTERNAL', dependency: 'HM_ADMISSION' },
      },
    ],
  };
}

export function masterDashboardV2EnvelopeTechnicalReadyFixture(): MasterDashboardV2ReadModelEnvelope {
  return {
    contractVersion: '1.0.0',
    generatedAt: '2026-12-19T04:00:00.000Z',
    correlationId: 'fixture-technical-hub',
    sections: {
      technical: {
        availability: 'READY',
        payload: masterDashboardV2TechnicalPayloadFixture(),
      },
    },
    observations: {},
  };
}