/** MasterDashboardIntegrationSignalPort v1 — aligns with integration-signal-port.v1.md */

export const MASTER_DASHBOARD_INTEGRATION_SIGNAL_PORT_CONTRACT_VERSION = '1.0.0-candidate' as const;

export type IntegrationSignalErrorCode =
  | 'BLOCKED_EXTERNAL'
  | 'NOT_APPLICABLE'
  | 'PRODUCER_UNAVAILABLE';

export type IntegrationSignalError = {
  readonly code: IntegrationSignalErrorCode;
  readonly message: string;
};

export type IntegrationSignalResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: IntegrationSignalError };

export type DimoPollingObservation = {
  readonly observedAt: string | null;
};

export type DimoR9WebhookObservation = {
  readonly checkedAt: string | null;
  readonly overall: string;
  readonly isStale: boolean;
};

export type HighMobilityIngestionObservation = {
  readonly lastReceivedAt: string | null;
  readonly configured: boolean;
};

export function integrationSignalBlockedExternal(
  message = 'External integration producer gate closed',
): IntegrationSignalResult<never> {
  return {
    ok: false,
    error: { code: 'BLOCKED_EXTERNAL', message },
  };
}

export function integrationSignalNotApplicable(
  message = 'Integration not configured for this deployment',
): IntegrationSignalResult<never> {
  return {
    ok: false,
    error: { code: 'NOT_APPLICABLE', message },
  };
}