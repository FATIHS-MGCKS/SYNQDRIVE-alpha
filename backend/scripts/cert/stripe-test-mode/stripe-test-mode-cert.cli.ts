#!/usr/bin/env npx ts-node
/**
 * STI-P2-PR-024 Stripe Test Mode certification harness CLI.
 * Default: plan-only — no Stripe network, no mutations.
 * Execute requires STRIPE_TEST_MODE_WRITE + sk_test_* (separate Owner authorization).
 */
import { runStripeTestModeCertification } from './stripe-test-mode-cert.harness.runner';
import { serializeEvidenceBundleJson } from './stripe-test-mode-cert.evidence.serializer';
import type { StripeTestModeCertRunMode } from './stripe-test-mode-cert.evidence.types';

function parseArgs(argv: string[]): {
  runMode: StripeTestModeCertRunMode;
  json: boolean;
  scenarioIds: string[];
} {
  let runMode: StripeTestModeCertRunMode = 'plan';
  let json = false;
  const scenarioIds: string[] = [];

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') {
      json = true;
    } else if (arg === '--validate-config') {
      runMode = 'validate-config';
    } else if (arg === '--execute') {
      runMode = 'execute';
    } else if (arg === '--plan') {
      runMode = 'plan';
    } else if (arg === '--scenario' && argv[i + 1]) {
      scenarioIds.push(argv[++i]);
    }
  }

  return { runMode, json, scenarioIds };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv);
  try {
    const result = await runStripeTestModeCertification({
      runMode: args.runMode,
      scenarioFilter: args.scenarioIds.length ? args.scenarioIds : undefined,
    });

    if (args.json) {
      console.log(serializeEvidenceBundleJson(result.bundle));
    } else {
      console.log(`STI Stripe Test Mode certification harness (${args.runMode})`);
      console.log(`bundleId: ${result.bundle.bundleId}`);
      console.log(`scenarios: ${result.bundle.summary.total}`);
      console.log(`writeAuthorized: ${result.bundle.authorization.writeAuthorized}`);
      console.log(`liveStripeCallsAttempted: ${result.bundle.authorization.liveStripeCallsAttempted}`);
      console.log(`evidenceSha256: ${result.bundle.evidenceSha256}`);
    }
    process.exit(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  }
}

main();