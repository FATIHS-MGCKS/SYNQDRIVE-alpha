/** STI-P2-PR-024 — Stripe Test Mode certification harness constants. */

export const STRIPE_TEST_MODE_CERT_EVIDENCE_SCHEMA = 'sti.stripe-test-mode-cert.v1' as const;

export const STRIPE_TEST_MODE_CERT_HARNESS_VERSION = '2026-12-23.pr-024.1' as const;

/** Optional attestation token recorded in evidence when Owner authorizes a certification run. */
export const STRIPE_TEST_MODE_OWNER_RESERVATION_TOKEN_ENV =
  'STRIPE_TEST_MODE_OWNER_RESERVATION_TOKEN' as const;

export const JA_STI_SCENARIO_IDS = [
  'JA-STI-01',
  'JA-STI-02',
  'JA-STI-03',
  'JA-STI-04',
  'JA-STI-05',
  'JA-STI-06',
  'JA-STI-07',
  'JA-STI-08',
  'JA-STI-09',
  'JA-STI-10',
] as const;

export type JaStiScenarioId = (typeof JA_STI_SCENARIO_IDS)[number];