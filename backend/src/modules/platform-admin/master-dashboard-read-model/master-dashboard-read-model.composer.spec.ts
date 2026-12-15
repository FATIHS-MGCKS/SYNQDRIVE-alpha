import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';
import { masterDashboardActionCenterReaderMock } from '../testing/master-dashboard-action-center-reader.mock';
import { masterDashboardProcessingReaderMock } from '../testing/master-dashboard-processing-reader.mock';
import { masterDashboardResilienceReaderMock } from '../testing/master-dashboard-resilience-reader.mock';
import type { MasterDashboardConnectivitySectionReader } from './readers/master-dashboard-connectivity-section.reader';

function composerWithMockReader(
  payload: Awaited<
    ReturnType<MasterDashboardConnectivitySectionReader['readTechnicalConnectivitySection']>
  >,
): MasterDashboardReadModelComposer {
  const reader = {
    readTechnicalConnectivitySection: jest.fn().mockResolvedValue(payload),
  } as unknown as MasterDashboardConnectivitySectionReader;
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
  const financialReader = {
    readBillingSnapshotSection: jest.fn().mockResolvedValue({
      availability: 'BLOCKED_EXTERNAL',
      payload: null,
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
  return new MasterDashboardReadModelComposer(
    reader,
    executiveReader as any,
    organizationsReader as any,
    identitiesReader as any,
    fleetReader as any,
    financialReader as any,
    masterDashboardActionCenterReaderMock() as any,
    masterDashboardProcessingReaderMock() as any,
    masterDashboardResilienceReaderMock() as any,
  );
}

describe('MasterDashboardReadModelComposer (P3-ARC-01 scaffold)', () => {
  it('returns fail-closed NOT_IMPLEMENTED operational slot', () => {
    const composer = composerWithMockReader({ contractVersion: '1.0.0', signals: [] });
    const envelope = composer.composeScaffoldEnvelope({
      correlationId: 'test-correlation',
      now: new Date('2026-12-10T12:00:00.000Z'),
    });
    expect(envelope.sections.operational).toEqual({
      availability: 'NOT_IMPLEMENTED',
      payload: null,
      cacheGeneration: 0,
    });
    expect(envelope.observations.clientMustNotTreatGeneratedAtAsSourceObservation).toBe(true);
  });
});