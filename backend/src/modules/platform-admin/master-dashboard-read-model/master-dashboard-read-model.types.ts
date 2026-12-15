/** Master Dashboard V2 read-model envelope (contract v1.0.0). */

export const MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION = '1.0.0' as const;

export type MasterDashboardV2SectionKey =
  | 'operational'
  | 'executive'
  | 'organizations'
  | 'identities'
  | 'fleet'
  | 'billing_snapshot'
  | 'technical'
  | 'action_center'
  | 'processing'
  | 'resilience';

export type MasterDashboardV2SectionAvailability =
  | 'READY'
  | 'BLOCKED_EXTERNAL'
  | 'UNAVAILABLE'
  | 'NOT_IMPLEMENTED';

export interface MasterDashboardV2SectionSlot<TPayload = Record<string, unknown> | null> {
  availability: MasterDashboardV2SectionAvailability;
  payload: TPayload;
  cacheGeneration?: number;
}

export interface MasterDashboardV2ReadModelEnvelope {
  contractVersion: typeof MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION;
  generatedAt: string;
  correlationId: string;
  sections: Partial<Record<MasterDashboardV2SectionKey, MasterDashboardV2SectionSlot>>;
  observations: {
    clientMustNotTreatGeneratedAtAsSourceObservation?: boolean;
    compositionVerifiedAt?: string;
  };
  moduleErrors?: Partial<Record<string, string>>;
}