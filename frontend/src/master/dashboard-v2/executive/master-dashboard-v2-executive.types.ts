/** Client mirror of P4 executive section (read-model v2 envelope slot). */

import type { MasterDashboardV2ActionCenterSectionPayload } from '../action-center/master-dashboard-v2-action-center.types';
import type {
  MasterDashboardV2FinancialSectionPayload,
  MasterDashboardV2OrganizationsSectionPayload,
} from '../business/master-dashboard-v2-business.types';
import type { MasterDashboardV2TechnicalSectionPayload } from '../technical/master-dashboard-v2-technical.types';

export const MASTER_DASHBOARD_V2_EXECUTIVE_CONTRACT_VERSION = '1.0.0' as const;

export type MasterDashboardV2SectionAvailability =
  | 'READY'
  | 'BLOCKED_EXTERNAL'
  | 'UNAVAILABLE'
  | 'NOT_IMPLEMENTED';

export interface MasterDashboardV2ExecutiveActiveOrganizationsKpi {
  value: number | null;
  unknownCount: boolean;
}

export interface MasterDashboardV2ExecutiveOrgAttentionItem {
  organizationId: string;
  organizationName: string;
  reasons: string[];
  severity: 'critical' | 'warning';
}

export interface MasterDashboardV2ExecutiveOrgsNeedingAttentionKpi {
  count: number;
  items: MasterDashboardV2ExecutiveOrgAttentionItem[];
  queryFailed: boolean;
}

export interface MasterDashboardV2ExecutiveSectionPayload {
  contractVersion: typeof MASTER_DASHBOARD_V2_EXECUTIVE_CONTRACT_VERSION;
  kpis: {
    activeOrganizations: MasterDashboardV2ExecutiveActiveOrganizationsKpi;
    orgsNeedingAttention: MasterDashboardV2ExecutiveOrgsNeedingAttentionKpi;
  };
}

export interface MasterDashboardV2SectionSlot<TPayload = Record<string, unknown> | null> {
  availability: MasterDashboardV2SectionAvailability;
  payload: TPayload;
  cacheGeneration?: number;
}

export interface MasterDashboardV2ReadModelEnvelope {
  contractVersion: '1.0.0';
  generatedAt: string;
  correlationId: string;
  sections: Partial<{
    executive: MasterDashboardV2SectionSlot<MasterDashboardV2ExecutiveSectionPayload | null>;
    action_center: MasterDashboardV2SectionSlot<MasterDashboardV2ActionCenterSectionPayload | null>;
    billing_snapshot: MasterDashboardV2SectionSlot<MasterDashboardV2FinancialSectionPayload | null>;
    organizations: MasterDashboardV2SectionSlot<MasterDashboardV2OrganizationsSectionPayload | null>;
    technical: MasterDashboardV2SectionSlot<MasterDashboardV2TechnicalSectionPayload | null>;
  }>;
  observations: Record<string, unknown>;
  moduleErrors?: Partial<Record<string, string>>;
}

export type MasterDashboardV2ExecutiveAttentionReasonCode = 'PAST_DUE' | 'RECONCILIATION_DRIFT';