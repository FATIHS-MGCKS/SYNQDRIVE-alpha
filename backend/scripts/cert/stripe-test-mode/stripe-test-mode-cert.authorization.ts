import {
  assertTestModeStripeKey,
  resolveStripeTestModeWriteAuthorization,
} from '../../../src/modules/billing/stripe-sandbox.fixture.util';
import type { StripeTestModeCertAuthorizationEvidence } from './stripe-test-mode-cert.evidence.types';

export interface StripeTestModeCertConfigValidation {
  ok: boolean;
  messages: string[];
  stripeSecretKeyPresent: boolean;
}

export function validateStripeTestModeHarnessConfig(
  env: NodeJS.ProcessEnv = process.env,
): StripeTestModeCertConfigValidation {
  const messages: string[] = [];
  const secret = env.STRIPE_SECRET_KEY?.trim();
  const stripeSecretKeyPresent = Boolean(secret);

  if (!secret) {
    messages.push('STRIPE_SECRET_KEY unset — plan/validate-config modes OK; live execute requires sk_test_*');
  } else {
    try {
      assertTestModeStripeKey(secret);
      messages.push('STRIPE_SECRET_KEY passes test-mode guard (sk_test_*, sk_live_* rejected)');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      messages.push(message);
      return { ok: false, messages, stripeSecretKeyPresent };
    }
  }

  return { ok: true, messages, stripeSecretKeyPresent };
}

export function buildAuthorizationEvidence(
  runMode: 'plan' | 'execute' | 'validate-config',
  liveStripeCallsAttempted: number,
  env: NodeJS.ProcessEnv = process.env,
): StripeTestModeCertAuthorizationEvidence {
  const write = resolveStripeTestModeWriteAuthorization(env);
  const liveExecutionEligible =
    runMode === 'execute' && write.authorized && liveStripeCallsAttempted === 0;

  return {
    writeAuthorized: write.authorized,
    denialReason: write.authorized ? null : write.denialReason ?? 'unknown',
    liveExecutionEligible,
    liveStripeCallsAttempted,
  };
}

export function assertExecuteModeWriteAuthorization(env: NodeJS.ProcessEnv = process.env): void {
  const write = resolveStripeTestModeWriteAuthorization(env);
  if (!write.authorized) {
    throw new Error(`Stripe Test Mode execute refused: ${write.denialReason}`);
  }
}