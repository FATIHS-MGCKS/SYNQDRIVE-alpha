import { createHash, randomUUID } from 'node:crypto';
import {
  STRIPE_TEST_MODE_CERT_EVIDENCE_SCHEMA,
  STRIPE_TEST_MODE_CERT_HARNESS_VERSION,
} from './stripe-test-mode-cert.constants';
import type {
  StripeTestModeCertEvidenceBundle,
  StripeTestModeCertScenarioEvidence,
  StripeTestModeCertRunMode,
} from './stripe-test-mode-cert.evidence.types';
import type { StripeTestModeCertAuthorizationEvidence } from './stripe-test-mode-cert.evidence.types';

function stableStringify(value: unknown): string {
  return JSON.stringify(value);
}

export function hashOwnerReservationToken(token: string): string {
  return createHash('sha256').update(token.trim()).digest('hex').slice(0, 16);
}

export function buildScenarioEvidencePlaceholders(
  partial: Omit<
    StripeTestModeCertScenarioEvidence,
    'stripeRequestIds' | 'stripeObjectIds' | 'startedAtUtc' | 'completedAtUtc'
  > & {
    stripeRequestIds?: string[];
    stripeObjectIds?: Record<string, string>;
    startedAtUtc?: string;
    completedAtUtc?: string;
  },
): StripeTestModeCertScenarioEvidence {
  const now = new Date().toISOString();
  return {
    ...partial,
    startedAtUtc: partial.startedAtUtc ?? now,
    completedAtUtc: partial.completedAtUtc ?? now,
    stripeRequestIds: partial.stripeRequestIds ?? ['req_***REDACTED***'],
    stripeObjectIds: partial.stripeObjectIds ?? {},
  };
}

export function summarizeScenarioEvidence(
  scenarios: StripeTestModeCertScenarioEvidence[],
): StripeTestModeCertEvidenceBundle['summary'] {
  return {
    total: scenarios.length,
    planned: scenarios.filter((s) => s.status === 'PLANNED').length,
    configValidated: scenarios.filter((s) => s.status === 'CONFIG_VALIDATED').length,
    liveNotAutomated: scenarios.filter((s) => s.status === 'LIVE_NOT_AUTOMATED').length,
    passed: scenarios.filter((s) => s.status === 'PASSED').length,
    failed: scenarios.filter((s) => s.status === 'FAILED').length,
    skipped: scenarios.filter((s) => s.status === 'SKIPPED').length,
  };
}

export function sealEvidenceBundle(input: {
  runMode: StripeTestModeCertRunMode;
  authorization: StripeTestModeCertAuthorizationEvidence;
  scenarios: StripeTestModeCertScenarioEvidence[];
  pinnedStripeApiVersion: string | null;
  ownerReservationTokenSha256Prefix: string | null;
  notes: string[];
  bundleId?: string;
  recordedAtUtc?: string;
}): StripeTestModeCertEvidenceBundle {
  const recordedAtUtc = input.recordedAtUtc ?? new Date().toISOString();
  const bundleId = input.bundleId ?? randomUUID();
  const summary = summarizeScenarioEvidence(input.scenarios);

  const bodyForHash = {
    schema: STRIPE_TEST_MODE_CERT_EVIDENCE_SCHEMA,
    harnessVersion: STRIPE_TEST_MODE_CERT_HARNESS_VERSION,
    bundleId,
    recordedAtUtc,
    runMode: input.runMode,
    pinnedStripeApiVersion: input.pinnedStripeApiVersion,
    ownerReservationTokenSha256Prefix: input.ownerReservationTokenSha256Prefix,
    authorization: input.authorization,
    scenarios: input.scenarios,
    summary,
    notes: input.notes,
  };

  const evidenceSha256 = createHash('sha256').update(stableStringify(bodyForHash)).digest('hex');

  return {
    ...bodyForHash,
    evidenceSha256,
  };
}

export function serializeEvidenceBundleJson(bundle: StripeTestModeCertEvidenceBundle, pretty = true): string {
  return JSON.stringify(bundle, null, pretty ? 2 : 0);
}