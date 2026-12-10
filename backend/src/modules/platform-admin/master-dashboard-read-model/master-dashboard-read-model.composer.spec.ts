import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';

describe('MasterDashboardReadModelComposer (P3-ARC-01 scaffold)', () => {
  it('returns fail-closed NOT_IMPLEMENTED operational slot', () => {
    const composer = new MasterDashboardReadModelComposer();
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