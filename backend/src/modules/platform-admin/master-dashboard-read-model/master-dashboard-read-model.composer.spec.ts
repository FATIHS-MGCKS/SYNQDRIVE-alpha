import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';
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
  return new MasterDashboardReadModelComposer(reader, executiveReader as any);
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