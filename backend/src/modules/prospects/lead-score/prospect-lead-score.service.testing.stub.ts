import type { ProspectLeadScoreService } from './prospect-lead-score.service';

/** No-op lead score persistence for unit/integration tests that construct ProspectsService directly. */
export function prospectLeadScoreServiceTestingStub(): Pick<
  ProspectLeadScoreService,
  'findLatestForProspect' | 'recalculateAndPersist' | 'scheduleRecalculateForProspectIds'
> {
  return {
    findLatestForProspect: async () => null,
    recalculateAndPersist: async () => {
      throw new Error('prospectLeadScoreServiceTestingStub: recalculateAndPersist not wired');
    },
    scheduleRecalculateForProspectIds: async () => undefined,
  };
}