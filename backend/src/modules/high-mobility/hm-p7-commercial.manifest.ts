/**
 * HM-P7 — commercial integration + permanent CI harness pins (P5 superset).
 * CI gate: `HM_P7_COMMERCIAL_PG=1` (disposable PostgreSQL).
 */
import {
  HM_P5_PINNED_NPM_SCRIPTS,
  HM_P5_VO5B_ENV_GATES,
} from './hm-p5-dimo-parity.manifest';

export const HM_P7_VO5B_ENV_GATES = [
  ...HM_P5_VO5B_ENV_GATES,
  'HM_P7_COMMERCIAL_PG',
  'HM_P2B_WEBHOOK_DELIVERY_POSTGRES',
] as const;

export const HM_P7_PINNED_NPM_SCRIPTS = [
  ...HM_P5_PINNED_NPM_SCRIPTS,
  'test:high-mobility:p7-commercial:postgres',
  'test:high-mobility:p7-regression-matrix:unit',
  'test:high-mobility:p7-regression-matrix:postgres',
  'test:high-mobility:p7-webhook-ci-gate:unit',
  'test:high-mobility:p7-webhook-delivery:postgres',
  'test:high-mobility:p7-credentialed-harness:contract',
  'test:high-mobility:p7-billing-fixture:contract',
  'test:billing:sandbox-matrix',
] as const;

export const HM_P7_VO5B_BASH_INVOCATIONS = [
  'npm run test:high-mobility:p7-regression-matrix:unit',
  'npm run test:high-mobility:p7-commercial:postgres',
  'npm run test:high-mobility:p7-webhook-ci-gate:unit',
  'npm run test:high-mobility:p7-webhook-delivery:postgres',
  'npm run test:high-mobility:p7-credentialed-harness:contract',
  'npm run test:high-mobility:p7-billing-fixture:contract',
  'npm run test:billing:sandbox-matrix',
] as const;

/** Owner-opt-in only — must stay unset in routine CI (HM-F-013). */
export const HM_P7_CREDENTIALED_E2E_ENV = 'HM_P7_CREDENTIALED_E2E_ENABLED' as const;