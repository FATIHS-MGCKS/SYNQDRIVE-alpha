export const MASTER_DASHBOARD_FLEET_SECTION_CONTRACT_VERSION = '1.0.0' as const;

export type MasterDashboardDenominatorStateV1 = 'KNOWN' | 'UNKNOWN' | 'NOT_APPLICABLE';

export interface MasterDashboardFleetCountKpiV1 {
  value: number | null;
  unknownCount: boolean;
}

export interface MasterDashboardFleetSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_FLEET_SECTION_CONTRACT_VERSION;
  /** P4-KPI-05 / P4-FLT-01 — registry lifecycle ACTIVE vs total fleet */
  activeFleet: {
    active: MasterDashboardFleetCountKpiV1;
    total: MasterDashboardFleetCountKpiV1;
  };
  /** P4-KPI-06 / P4-CON-01 — DIMO-linked vehicles with live/standby freshness */
  telemetryReadiness: {
    readyCount: number;
    expectedTotal: number | null;
    unknownDenominator: MasterDashboardDenominatorStateV1;
    queryFailed: boolean;
  };
}