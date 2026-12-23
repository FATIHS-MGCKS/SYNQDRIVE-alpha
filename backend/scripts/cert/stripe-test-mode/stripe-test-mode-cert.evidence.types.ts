import type { JaStiScenarioId } from './stripe-test-mode-cert.constants';
import type { STRIPE_TEST_MODE_CERT_EVIDENCE_SCHEMA } from './stripe-test-mode-cert.constants';

export type StripeTestModeCertRunMode = 'validate-config' | 'plan' | 'execute';

export type StripeTestModeScenarioStatus =
  | 'PLANNED'
  | 'CONFIG_VALIDATED'
  | 'LIVE_NOT_AUTOMATED'
  | 'PASSED'
  | 'FAILED'
  | 'SKIPPED';

export type StripeTestModeEvidenceTier =
  | 'UNIT'
  | 'MOCKED_INTEGRATION'
  | 'POSTGRES_INTEGRATION'
  | 'CONTRACT'
  | 'GENUINE_STRIPE_TEST_MODE'
  | 'PRODUCTION_READ_ONLY';

export interface StripeTestModeCertScenarioEvidence {
  scenarioId: JaStiScenarioId;
  title: string;
  findings: string[];
  evidenceTier: StripeTestModeEvidenceTier;
  status: StripeTestModeScenarioStatus;
  startedAtUtc: string;
  completedAtUtc: string;
  /** Stripe `Request-Id` header values (redacted / placeholder when not collected). */
  stripeRequestIds: string[];
  /** Named Stripe object id slots — values are redacted placeholders in bundles. */
  stripeObjectIds: Record<string, string>;
  plannedSteps: string[];
  relatedAutomatedTests: string[];
  notes: string[];
}

export interface StripeTestModeCertAuthorizationEvidence {
  writeAuthorized: boolean;
  denialReason: string | null;
  /** True when run mode would permit outbound Stripe SDK calls (still fail-closed without write auth). */
  liveExecutionEligible: boolean;
  liveStripeCallsAttempted: number;
}

export interface StripeTestModeCertEvidenceBundle {
  schema: typeof STRIPE_TEST_MODE_CERT_EVIDENCE_SCHEMA;
  harnessVersion: string;
  bundleId: string;
  recordedAtUtc: string;
  runMode: StripeTestModeCertRunMode;
  pinnedStripeApiVersion: string | null;
  ownerReservationTokenSha256Prefix: string | null;
  authorization: StripeTestModeCertAuthorizationEvidence;
  scenarios: StripeTestModeCertScenarioEvidence[];
  summary: {
    total: number;
    planned: number;
    configValidated: number;
    liveNotAutomated: number;
    passed: number;
    failed: number;
    skipped: number;
  };
  evidenceSha256: string;
  notes: string[];
}