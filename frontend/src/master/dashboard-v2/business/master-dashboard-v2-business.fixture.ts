import type { MasterDashboardV2ReadModelEnvelope } from '../executive/master-dashboard-v2-executive.types';
import type {
  MasterDashboardV2FinancialSectionPayload,
  MasterDashboardV2OrganizationsSectionPayload,
} from './master-dashboard-v2-business.types';

export function masterDashboardV2FinancialPayloadFixture(): MasterDashboardV2FinancialSectionPayload {
  return {
    contractVersion: '1.3.0',
    window: { start: '2026-12-01T00:00:00.000Z', end: '2027-01-01T00:00:00.000Z' },
    asOf: '2026-12-15T12:00:00.000Z',
    contractedMrr: {
      minorUnits: 1_250_000,
      currency: 'EUR',
      stripeEnvironment: 'LIVE',
      commercialScope: 'COMMERCIAL',
      displayState: 'READY',
    },
    invoicedRecurring: {
      minorUnits: 980_000,
      currency: 'EUR',
      stripeEnvironment: 'LIVE',
      commercialScope: 'COMMERCIAL',
      displayState: 'READY',
      invoiceCount: 42,
    },
    usageEstimate: {
      minorUnits: 12_000,
      currency: 'EUR',
      confidence: 'MEDIUM',
      displayState: 'READY',
    },
    collectedCash: { minorUnits: 875_000, currency: 'EUR', displayState: 'READY' },
    receivables: { minorUnits: 45_000, currency: 'EUR', displayState: 'READY' },
    reconciliationDrift: { driftCount: 0, displayState: 'READY' },
    commercialClassification: { classification: 'COMMERCIAL', displayState: 'READY' },
  };
}

export function masterDashboardV2OrganizationsPayloadFixture(): MasterDashboardV2OrganizationsSectionPayload {
  return {
    contractVersion: '1.0.0',
    lifecycle: {
      total: { value: 120, unknownCount: false },
      active: { value: 98, unknownCount: false },
      pending: { value: 8, unknownCount: false },
      suspended: { value: 4, unknownCount: false },
      archived: { value: 10, unknownCount: false },
    },
    attention: { count: 0, items: [], queryFailed: false },
    platformUsers: { value: 540, unknownCount: false },
  };
}

export function masterDashboardV2EnvelopeBusinessReadyFixture(): MasterDashboardV2ReadModelEnvelope {
  return {
    contractVersion: '1.0.0',
    generatedAt: '2026-12-19T00:00:00.000Z',
    correlationId: 'fixture-business-hub',
    sections: {
      billing_snapshot: {
        availability: 'READY',
        payload: masterDashboardV2FinancialPayloadFixture(),
      },
      organizations: {
        availability: 'READY',
        payload: masterDashboardV2OrganizationsPayloadFixture(),
      },
    },
    observations: {},
  };
}