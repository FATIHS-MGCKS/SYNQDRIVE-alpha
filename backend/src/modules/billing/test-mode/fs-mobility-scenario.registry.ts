import type { JaObsScenarioId } from './joint-acceptance.constants';
import type { JointAcceptanceEvidenceTier } from './joint-acceptance.types';

export interface FsMobilityReplayScenarioDefinition {
  scenarioId: JaObsScenarioId;
  title: string;
  findings: string[];
  jointAcceptanceId: string;
  ownerObservationId: string;
  evidenceTier: JointAcceptanceEvidenceTier;
  plannedSteps: string[];
  relatedAutomatedTests: string[];
  relatedStiScenarioIds: string[];
}

/**
 * F.S Mobility **symptom-class** replay in an isolated test org (SUB-F-030 / OBS-001).
 * Does not authorize production org access or mutation.
 */
export const FS_MOBILITY_REPLAY_SCENARIO_REGISTRY: FsMobilityReplayScenarioDefinition[] = [
  {
    scenarioId: 'JA-OBS-001-FS-REPLAY',
    title: 'Cancelled subscription visible on MA org details (OBS-001 symptom class)',
    findings: ['SUB-F-030', 'SUB-F-027'],
    jointAcceptanceId: 'JA-OBS-001',
    ownerObservationId: 'OBS-001',
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    plannedSteps: [
      'Provision isolated test org (not F.S Mobility production org)',
      'Seed commercial contract + Stripe Test Mode subscription in cancellable state',
      'Execute terminal cancel via SUB lifecycle + STI webhook ingress (fixtures or T3)',
      'Assert MA billing tab + mirror status match lifecycle (SC-09, SC-10)',
      'Optional T5: Owner-authorized read-only snapshot of production org for symptom compare only',
    ],
    relatedAutomatedTests: [
      'backend/src/modules/billing/subscription-lifecycle.service.spec.ts',
      'backend/src/modules/billing/sti-acc-f024-tm-bundle.acceptance.spec.ts',
      'frontend/e2e/billing/tenant-billing.spec.ts',
    ],
    relatedStiScenarioIds: ['JA-STI-05', 'JA-STI-06'],
  },
];

export function assertFsMobilityReplayRegistryComplete(): void {
  const ids = new Set(FS_MOBILITY_REPLAY_SCENARIO_REGISTRY.map((s) => s.scenarioId));
  for (const required of ['JA-OBS-001-FS-REPLAY'] as const) {
    if (!ids.has(required)) {
      throw new Error(`F.S Mobility replay registry missing ${required}`);
    }
  }
}