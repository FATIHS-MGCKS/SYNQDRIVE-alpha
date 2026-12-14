import type {
  DimoPollingObservation,
  DimoR9WebhookObservation,
  HighMobilityIngestionObservation,
  IntegrationSignalResult,
} from './integration-signal.types';

export const MASTER_DASHBOARD_INTEGRATION_SIGNAL_PORT = Symbol(
  'MASTER_DASHBOARD_INTEGRATION_SIGNAL_PORT',
);

/** Consumer port — producer implements in Platform Admin adapters (P6-PR4). */
export interface MasterDashboardIntegrationSignalPort {
  getDimoPollingObservation(): Promise<IntegrationSignalResult<DimoPollingObservation>>;
  getDimoR9WebhookObservation(): Promise<IntegrationSignalResult<DimoR9WebhookObservation>>;
  getHighMobilityIngestionObservation(): Promise<
    IntegrationSignalResult<HighMobilityIngestionObservation>
  >;
}