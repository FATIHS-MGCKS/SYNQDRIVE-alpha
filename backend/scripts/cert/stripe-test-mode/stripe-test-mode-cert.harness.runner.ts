import { redactStripeObjectId } from '../../../src/modules/billing/stripe-sandbox.fixture.util';
import { getPinnedStripeApiVersion } from '../../../src/modules/billing/stripe-client.util';
import {
  STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY,
  assertRegistryCoversMandatoryJaStiScenarios,
} from './stripe-test-mode-cert.scenario-registry';
import {
  assertExecuteModeWriteAuthorization,
  buildAuthorizationEvidence,
  validateStripeTestModeHarnessConfig,
} from './stripe-test-mode-cert.authorization';
import {
  buildScenarioEvidencePlaceholders,
  hashOwnerReservationToken,
  sealEvidenceBundle,
} from './stripe-test-mode-cert.evidence.serializer';
import type { StripeTestModeCertEvidenceBundle } from './stripe-test-mode-cert.evidence.types';
import type { StripeTestModeCertRunMode } from './stripe-test-mode-cert.evidence.types';
import { STRIPE_TEST_MODE_OWNER_RESERVATION_TOKEN_ENV } from './stripe-test-mode-cert.constants';
import type { StripeTestModeCertNetworkPort } from './stripe-test-mode-cert.network-port';
import { defaultStripeTestModeCertNetworkPort } from './stripe-test-mode-cert.network-port';

export interface RunStripeTestModeCertificationInput {
  runMode: StripeTestModeCertRunMode;
  env?: NodeJS.ProcessEnv;
  networkPort?: StripeTestModeCertNetworkPort;
  scenarioFilter?: string[];
}

export interface RunStripeTestModeCertificationResult {
  bundle: StripeTestModeCertEvidenceBundle;
  configValidation: ReturnType<typeof validateStripeTestModeHarnessConfig>;
}

function resolveOwnerReservationTokenPrefix(env: NodeJS.ProcessEnv): string | null {
  const token = env[STRIPE_TEST_MODE_OWNER_RESERVATION_TOKEN_ENV]?.trim();
  if (!token) {
    return null;
  }
  return hashOwnerReservationToken(token);
}

function buildObjectIdPlaceholders(
  slots: string[],
): Record<string, string> {
  return Object.fromEntries(slots.map((slot) => [slot, redactStripeObjectId(`${slot}_placeholder`)]));
}

export async function runStripeTestModeCertification(
  input: RunStripeTestModeCertificationInput,
): Promise<RunStripeTestModeCertificationResult> {
  assertRegistryCoversMandatoryJaStiScenarios();

  const env = input.env ?? process.env;
  const networkPort = input.networkPort ?? defaultStripeTestModeCertNetworkPort;
  const configValidation = validateStripeTestModeHarnessConfig(env);

  if (input.runMode === 'execute') {
    assertExecuteModeWriteAuthorization(env);
  }

  if (input.runMode === 'validate-config' && !configValidation.ok) {
    throw new Error(`Stripe Test Mode harness config invalid: ${configValidation.messages.join('; ')}`);
  }

  const filter = input.scenarioFilter?.length
    ? new Set(input.scenarioFilter)
    : null;

  const scenarios = STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY.filter((def) =>
    filter ? filter.has(def.scenarioId) : true,
  ).map((def) => {
    let status: 'PLANNED' | 'CONFIG_VALIDATED' | 'LIVE_NOT_AUTOMATED' = 'PLANNED';
    const notes: string[] = [];
    if (def.teardownPolicy) {
      notes.push(`teardown: ${def.teardownPolicy}`);
    }

    if (input.runMode === 'validate-config') {
      status = 'CONFIG_VALIDATED';
      notes.push('validate-config: registry entry verified; no Stripe network');
    } else if (input.runMode === 'execute') {
      status = 'LIVE_NOT_AUTOMATED';
      notes.push(
        'execute: write authorization satisfied; automated live steps not enabled in harness v1 — follow plannedSteps with Owner playbook',
      );
    } else {
      notes.push('plan: dry-run playbook only — no Stripe network');
    }

    return buildScenarioEvidencePlaceholders({
      scenarioId: def.scenarioId,
      title: def.title,
      findings: def.findings,
      evidenceTier: def.evidenceTier,
      status,
      plannedSteps: def.plannedSteps,
      relatedAutomatedTests: def.relatedAutomatedTests,
      stripeObjectIds: buildObjectIdPlaceholders(def.stripeObjectIdSlots),
      notes,
    });
  });

  if (input.runMode === 'execute') {
    for (const def of STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY) {
      if (def.automatedLiveExecution) {
        await networkPort.invokeLiveScenarioStep(def.scenarioId, 0);
      }
    }
  }

  const liveStripeCallsAttempted = networkPort.attemptedOutboundCalls;

  const authorization = buildAuthorizationEvidence(
    input.runMode === 'validate-config' ? 'validate-config' : input.runMode,
    liveStripeCallsAttempted,
    env,
  );

  const pinnedStripeApiVersion = (() => {
    try {
      return getPinnedStripeApiVersion();
    } catch {
      return null;
    }
  })();

  const bundle = sealEvidenceBundle({
    runMode: input.runMode,
    authorization,
    scenarios,
    pinnedStripeApiVersion,
    ownerReservationTokenSha256Prefix: resolveOwnerReservationTokenPrefix(env),
    notes: [
      ...configValidation.messages,
      'STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED must remain off unless separate Owner financial activation',
      'Harness default: plan-only / validate-config — STRIPE_TEST_MODE_WRITE required for execute',
    ],
  });

  return { bundle, configValidation };
}