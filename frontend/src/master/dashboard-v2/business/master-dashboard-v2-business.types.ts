import type { MasterDashboardV2SectionAvailability } from '../executive/master-dashboard-v2-executive.types';

export const MASTER_DASHBOARD_V2_FINANCIAL_CONTRACT_VERSION = '1.3.0' as const;
export const MASTER_DASHBOARD_V2_ORGANIZATIONS_CONTRACT_VERSION = '1.0.0' as const;

export type MasterDashboardV2FinancialKpiDisplayState =
  | 'READY'
  | 'HIDDEN_UNSUPPORTED_CURRENCY'
  | 'BLOCKED_EXTERNAL'
  | 'UNAVAILABLE';

export interface MasterDashboardV2FinancialMoneyKpi {
  minorUnits: number | null;
  currency: string | null;
  stripeEnvironment: 'LIVE' | 'TEST' | 'UNKNOWN';
  commercialScope: string;
  displayState: MasterDashboardV2FinancialKpiDisplayState;
}

export interface MasterDashboardV2FinancialSimpleMoneyKpi {
  minorUnits: number | null;
  currency: string | null;
  displayState: MasterDashboardV2FinancialKpiDisplayState;
}

export interface MasterDashboardV2FinancialSectionPayload {
  contractVersion: typeof MASTER_DASHBOARD_V2_FINANCIAL_CONTRACT_VERSION;
  window: { start: string; end: string };
  asOf: string;
  contractedMrr: MasterDashboardV2FinancialMoneyKpi;
  invoicedRecurring: MasterDashboardV2FinancialMoneyKpi & { invoiceCount: number | null };
  usageEstimate: MasterDashboardV2FinancialSimpleMoneyKpi & {
    confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN' | null;
  };
  collectedCash: MasterDashboardV2FinancialSimpleMoneyKpi;
  receivables: MasterDashboardV2FinancialSimpleMoneyKpi;
  reconciliationDrift: { driftCount: number | null; displayState: MasterDashboardV2FinancialKpiDisplayState };
  commercialClassification: { classification: string; displayState: MasterDashboardV2FinancialKpiDisplayState };
}

export interface MasterDashboardV2OrgCountKpi {
  value: number | null;
  unknownCount: boolean;
}

export interface MasterDashboardV2OrganizationsSectionPayload {
  contractVersion: typeof MASTER_DASHBOARD_V2_ORGANIZATIONS_CONTRACT_VERSION;
  lifecycle: {
    total: MasterDashboardV2OrgCountKpi;
    active: MasterDashboardV2OrgCountKpi;
    pending: MasterDashboardV2OrgCountKpi;
    suspended: MasterDashboardV2OrgCountKpi;
    archived: MasterDashboardV2OrgCountKpi;
  };
  attention: {
    count: number;
    items: unknown[];
    queryFailed: boolean;
  };
  platformUsers: MasterDashboardV2OrgCountKpi;
}

export type MasterDashboardV2BusinessSectionAvailability = MasterDashboardV2SectionAvailability;