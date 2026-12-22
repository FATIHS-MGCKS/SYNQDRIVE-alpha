import { registerAs } from '@nestjs/config';
import { PINNED_STRIPE_API_VERSION } from '@shared/stripe/stripe-api-version';
import {
  resolveStripeEnvironment,
  validateStripeEnvironmentOrThrow,
} from '@shared/stripe/stripe-environment.util';
import {
  resolveStripeRequiredInProduction,
  validateStripeStartupPolicyOrThrow,
} from '@shared/stripe/stripe-startup-policy.util';
import {
  DEFAULT_STRIPE_WEBHOOK_TOLERANCE_SECONDS,
  resolveStripeWebhookLifecycleAdapterEnabled,
  resolveStripeOpd01ProviderEvidenceEnabled,
  resolveStripeWebhookMappingRetryEnabled,
  resolveStripeWebhookReplayEnabled,
} from '@shared/stripe/stripe-webhook-security.util';

export default registerAs('stripe', () => {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  const requireStripeInProduction = resolveStripeRequiredInProduction(
    process.env.STRIPE_REQUIRED_IN_PRODUCTION,
  );
  const accountId = process.env.STRIPE_ACCOUNT_ID?.trim() || '';
  const accountIdVerified = process.env.STRIPE_ACCOUNT_ID_VERIFIED?.trim().toLowerCase() === 'true';
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  const connectWebhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET?.trim() || '';
  const currency = (process.env.STRIPE_CURRENCY || 'eur').toLowerCase();
  const defaultPriceId = process.env.STRIPE_DEFAULT_PRICE_ID?.trim() || '';
  const portalReturnUrl =
    process.env.STRIPE_CUSTOMER_PORTAL_RETURN_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    '';
  const webhookToleranceSeconds = Number.parseInt(
    process.env.STRIPE_WEBHOOK_TOLERANCE_SECONDS?.trim() ?? '',
    10,
  );

  const environment = resolveStripeEnvironment({
    nodeEnv,
    secretKey,
    explicitEnvironment: process.env.STRIPE_ENVIRONMENT,
    allowTestInProduction:
      process.env.STRIPE_ALLOW_TEST_IN_PRODUCTION?.trim().toLowerCase() === 'true',
  });

  validateStripeStartupPolicyOrThrow({
    nodeEnv,
    secretKey,
    requireStripeInProduction,
  });

  if (secretKey) {
    validateStripeEnvironmentOrThrow(environment);
  }

  return {
    apiVersion: PINNED_STRIPE_API_VERSION,
    secretKey,
    accountId,
    accountIdVerified,
    requireStripeInProduction,
    webhookSecret,
    connectWebhookSecret,
    currency,
    defaultPriceId,
    portalReturnUrl,
    webhookToleranceSeconds: Number.isFinite(webhookToleranceSeconds)
      ? webhookToleranceSeconds
      : DEFAULT_STRIPE_WEBHOOK_TOLERANCE_SECONDS,
    configured: Boolean(secretKey),
    webhookConfigured: Boolean(webhookSecret),
    webhookReplayEnabled: resolveStripeWebhookReplayEnabled(
      process.env.STRIPE_WEBHOOK_REPLAY_ENABLED,
    ),
    webhookMappingRetryEnabled: resolveStripeWebhookMappingRetryEnabled(
      process.env.STRIPE_WEBHOOK_MAPPING_RETRY_ENABLED,
    ),
    webhookLifecycleAdapterEnabled: resolveStripeWebhookLifecycleAdapterEnabled(
      process.env.STRIPE_WEBHOOK_LIFECYCLE_ADAPTER_ENABLED,
    ),
    opd01ProviderEvidenceEnabled: resolveStripeOpd01ProviderEvidenceEnabled(
      process.env.STRIPE_OPD01_PROVIDER_EVIDENCE_ENABLED,
    ),
    connectWebhookConfigured: Boolean(connectWebhookSecret),
    environment: environment.explicitEnvironment ?? environment.runtimeEnvironment,
    explicitEnvironmentSetting: process.env.STRIPE_ENVIRONMENT?.trim() || null,
    runtimeEnvironment: environment.runtimeEnvironment,
    billingStripeMode: environment.billingStripeMode,
    allowTestInProduction: environment.allowTestInProduction,
    connectAccountGeneration: (
      process.env.STRIPE_CONNECT_ACCOUNT_GENERATION?.trim() || 'V1'
    ).toUpperCase(),
    connectReturnUrl:
      process.env.STRIPE_CONNECT_RETURN_URL?.trim() ||
      process.env.APP_URL?.trim() ||
      portalReturnUrl,
    connectRefreshUrl:
      process.env.STRIPE_CONNECT_REFRESH_URL?.trim() ||
      process.env.APP_URL?.trim() ||
      portalReturnUrl,
    checkoutSuccessUrl:
      process.env.STRIPE_CHECKOUT_SUCCESS_URL?.trim() ||
      process.env.APP_URL?.trim() ||
      portalReturnUrl,
    checkoutCancelUrl:
      process.env.STRIPE_CHECKOUT_CANCEL_URL?.trim() ||
      process.env.APP_URL?.trim() ||
      portalReturnUrl,
  };
});
