import type { HmAppConfig, HmDualAppConfig } from '@config/high-mobility.config';
import type { HmAppContainerKey } from '../high-mobility-webhook-delivery.service';

export type HmRestOutboundRole = 'healthFleet' | 'telemetryFleet' | 'shared';

/**
 * OAuth/REST outbound credentials: prefer unified HM_APP when configured.
 */
export function resolveHmOAuthApp(
  dual: HmDualAppConfig,
  container: HmAppContainerKey,
): HmAppConfig {
  if (dual.unifiedApp?.oauthReady) {
    return dual.unifiedApp;
  }
  return container === 'healthApp' ? dual.healthApp : dual.telemetryApp;
}

/**
 * Webhook HMAC secret scope — never substitute a different container's secret when configured.
 */
export function resolveHmWebhookApp(
  dual: HmDualAppConfig,
  container: HmAppContainerKey,
): HmAppConfig {
  const containerApp = container === 'healthApp' ? dual.healthApp : dual.telemetryApp;
  if (containerApp.webhookSecret?.trim()) {
    return containerApp;
  }
  if (dual.unifiedApp?.webhookSecret?.trim()) {
    return dual.unifiedApp;
  }
  return containerApp;
}

/**
 * REST API base URL for fleet operations — unified overrides per-container when OAuth-unified.
 */
export function resolveHmFleetRestApp(
  dual: HmDualAppConfig,
  role: HmRestOutboundRole,
): HmAppConfig {
  if (dual.unifiedApp?.oauthReady) {
    return dual.unifiedApp;
  }
  if (role === 'telemetryFleet') {
    return dual.telemetryApp;
  }
  return dual.healthApp;
}