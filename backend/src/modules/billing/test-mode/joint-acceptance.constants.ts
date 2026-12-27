/** SUB-P2-PR-052 — joint STI/SUB Stripe Test Mode + F.S Mobility scenario harness constants. */

export const JOINT_ACCEPTANCE_EVIDENCE_SCHEMA = 'sub.joint-sti-stripe-test-mode.v1' as const;

export const JOINT_ACCEPTANCE_HARNESS_VERSION = '2026-12-27.pr-052.1' as const;

/**
 * Planning gate label (not an env var). Genuine Stripe Test Mode mutations and T3/CAT-03
 * financial-truth closure require Owner admission — see {@link STRIPE_TEST_ADMISSION_ENV}.
 */
export const STRIPE_TEST_ADMISSION_REQUIRED = 'STRIPE_TEST_ADMISSION_REQUIRED' as const;

/** Owner admission hook for T3 execute / financial-truth attestation (distinct from harness scaffolding). */
export const STRIPE_TEST_ADMISSION_ENV = 'STRIPE_TEST_ADMISSION' as const;

/** Override isolated SynqDrive organization id used by joint scenarios (never production F.S Mobility). */
export const JOINT_ACCEPTANCE_ISOLATED_TEST_ORG_ENV = 'SUB_JOINT_ACCEPTANCE_TEST_ORG_ID' as const;

/**
 * Production F.S Mobility Services org — **read-only / T5** evidence only.
 * Harness rejects mutations when this id is targeted (CAT-03).
 */
export const FS_MOBILITY_PRODUCTION_ORG_ID = 'faa710c9-6d91-4079-a7d5-91fdccdec14a' as const;

export const DEFAULT_JOINT_ACCEPTANCE_ISOLATED_ORG_ID = 'org-sub-p2-joint-acceptance-isolated' as const;

export const JA_OBS_SCENARIO_IDS = ['JA-OBS-001-FS-REPLAY'] as const;

export type JaObsScenarioId = (typeof JA_OBS_SCENARIO_IDS)[number];