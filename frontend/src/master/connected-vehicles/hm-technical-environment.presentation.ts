import type { HmMqttConsumerStatusDto } from '../../lib/api';

/** F-018: operator-facing HM transport readout without raw credentials or ids. */
export interface HmTechnicalEnvironmentView {
  environment: string;
  connectionState: string;
  mqttEnabledLabel: string;
  certConfiguredLabel: string;
  lastConnectedAt: string | null;
  lastMessageAt: string | null;
  applicationIdRedacted: string;
  consumerGroupRedacted: string;
  lastErrorMessage: string | null;
}

export function redactHmIdentifier(value: string | null | undefined): string {
  const raw = (value ?? '').trim();
  if (!raw) return '—';
  if (raw.length <= 8) return '••••';
  return `${raw.slice(0, 4)}••••${raw.slice(-4)}`;
}

export function buildHmTechnicalEnvironmentView(
  status: HmMqttConsumerStatusDto | null,
): HmTechnicalEnvironmentView | null {
  if (!status) return null;
  return {
    environment: status.environment || '—',
    connectionState: status.connectionState,
    mqttEnabledLabel: status.mqttEnabled ? 'yes' : 'no',
    certConfiguredLabel: status.certConfigured ? 'yes' : 'no',
    lastConnectedAt: status.lastConnectedAt,
    lastMessageAt: status.lastMessageAt,
    applicationIdRedacted: redactHmIdentifier(status.applicationId),
    consumerGroupRedacted: redactHmIdentifier(status.consumerGroup),
    lastErrorMessage: status.lastErrorMessage,
  };
}