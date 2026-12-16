import {
  MASTER_DASHBOARD_HISTORICAL_FACT_CONTRACT_VERSION,
  isMasterDashboardHistoricalContractV1Enabled,
} from './master-dashboard-historical.config';

export class MasterDashboardHistoricalWriterDisabledError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MasterDashboardHistoricalWriterDisabledError';
  }
}

/** Fail-closed gate before any historical fact persistence (P7-MIG-02). */
export function assertMasterDashboardHistoricalFactWriterEnabled(
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (!isMasterDashboardHistoricalContractV1Enabled(env)) {
    throw new MasterDashboardHistoricalWriterDisabledError(
      `Historical fact writer disabled: set ${'MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED'}=1 to enable contract ${MASTER_DASHBOARD_HISTORICAL_FACT_CONTRACT_VERSION}`,
    );
  }
}