/**
 * HM-P3-E — pinned VO-5B / V2B / HM P3 regression suites (disposable PG matrix).
 * CI gate: `HM_P3E_REGRESSION_MATRIX_PG=1`.
 */
export const HM_P3E_VO5B_ENV_GATES = [
  'VO5A_OFFBOARDING_PG',
  'VO5B_REGISTRY_BILLING_PG',
  'V2B_HM_ONLY_CANONICAL_PG',
  'HM_P3A_REGISTER_CANONICAL_PG',
  'HM_P3B_EXCLUSIVITY_IDENTITY_PG',
  'HM_P3C_DISCONNECT_OFFBOARD_PG',
  'HM_P3D_LEGACY_UPGRADE_PG',
  'HM_P3E_REGRESSION_MATRIX_PG',
] as const;

/** npm scripts executed by VO-5B orchestration + P3-E matrix pin table */
export const HM_P3E_PINNED_NPM_SCRIPTS = [
  'test:vehicle-onboarding:vo5a:postgres',
  'test:vehicle-onboarding:vo5b:postgres',
  'test:vehicle-onboarding:v2b-hm-only-pg03:postgres',
  'test:high-mobility:p3a-register-canonical:postgres',
  'test:high-mobility:p3b-exclusivity-identity:postgres',
  'test:high-mobility:p3c-disconnect-offboard:postgres',
  'test:high-mobility:p3d-legacy-upgrade:postgres',
  'test:vehicle-onboarding:v2b-provider-billing-parity:postgres',
  'test:vehicle-onboarding:v2b-hm-readiness-observation:postgres',
  'test:high-mobility:p3e-regression-matrix:postgres',
  'test:high-mobility:p3e-regression-matrix:unit',
] as const;