import {
  resolveStripeTestModeWriteAuthorization,
  requireStripeTestModeWriteAuthorization,
} from '../stripe-sandbox.fixture.util';
import {
  DEFAULT_JOINT_ACCEPTANCE_ISOLATED_ORG_ID,
  FS_MOBILITY_PRODUCTION_ORG_ID,
  JOINT_ACCEPTANCE_ISOLATED_TEST_ORG_ENV,
  STRIPE_TEST_ADMISSION_ENV,
  STRIPE_TEST_ADMISSION_REQUIRED,
} from './joint-acceptance.constants';
import type { JointAcceptanceAdmissionEvidence } from './joint-acceptance.types';

export interface StripeTestAdmissionResolution {
  authorized: boolean;
  denialReason?: string;
}

export function resolveIsolatedTestOrgId(env: NodeJS.ProcessEnv = process.env): string {
  const override = env[JOINT_ACCEPTANCE_ISOLATED_TEST_ORG_ENV]?.trim();
  return override && override.length > 0 ? override : DEFAULT_JOINT_ACCEPTANCE_ISOLATED_ORG_ID;
}

export function assertOrganizationSafeForHarnessMutation(organizationId: string): void {
  const normalized = organizationId.trim().toLowerCase();
  if (normalized === FS_MOBILITY_PRODUCTION_ORG_ID.toLowerCase()) {
    throw new Error(
      `CAT-03: production F.S Mobility org (${FS_MOBILITY_PRODUCTION_ORG_ID}) is excluded from harness mutations`,
    );
  }
}

export function resolveStripeTestAdmission(env: NodeJS.ProcessEnv = process.env): StripeTestAdmissionResolution {
  const flag = env[STRIPE_TEST_ADMISSION_ENV]?.trim();
  if (!flag || flag === '0' || flag.toLowerCase() === 'false') {
    return {
      authorized: false,
      denialReason: `${STRIPE_TEST_ADMISSION_ENV} must be set to an affirmative value (${STRIPE_TEST_ADMISSION_REQUIRED}) before T3 execute or financial-truth attestation`,
    };
  }
  return { authorized: true };
}

export function assertStripeTestAdmissionForExecute(env: NodeJS.ProcessEnv = process.env): void {
  const admission = resolveStripeTestAdmission(env);
  if (!admission.authorized) {
    throw new Error(`Stripe Test admission refused: ${admission.denialReason}`);
  }
}

export function assertExecuteModeJointAuthorization(env: NodeJS.ProcessEnv = process.env): void {
  assertStripeTestAdmissionForExecute(env);
  requireStripeTestModeWriteAuthorization(env);
  assertOrganizationSafeForHarnessMutation(resolveIsolatedTestOrgId(env));
}

export function buildJointAdmissionEvidence(
  runMode: 'plan' | 'validate-config' | 'execute',
  liveStripeCallsAttempted: number,
  env: NodeJS.ProcessEnv = process.env,
): JointAcceptanceAdmissionEvidence {
  const admission = resolveStripeTestAdmission(env);
  const write = resolveStripeTestModeWriteAuthorization(env);
  const isolatedTestOrgId = resolveIsolatedTestOrgId(env);

  let productionFsMobilityOrgBlocked = true;
  try {
    assertOrganizationSafeForHarnessMutation(isolatedTestOrgId);
  } catch {
    productionFsMobilityOrgBlocked = false;
  }

  const t3FinancialTruthEligible =
    runMode === 'execute' &&
    admission.authorized &&
    write.authorized &&
    productionFsMobilityOrgBlocked &&
    liveStripeCallsAttempted >= 0;

  const cat03ExecuteEligible = t3FinancialTruthEligible && admission.authorized;

  return {
    admissionGate: STRIPE_TEST_ADMISSION_REQUIRED,
    testAdmissionAuthorized: admission.authorized,
    testAdmissionDenialReason: admission.authorized ? null : admission.denialReason ?? 'unknown',
    stripeWriteAuthorized: write.authorized,
    stripeWriteDenialReason: write.authorized ? null : write.denialReason ?? 'unknown',
    isolatedTestOrgId,
    productionFsMobilityOrgBlocked,
    t3FinancialTruthEligible,
    cat03ExecuteEligible,
    liveStripeCallsAttempted,
  };
}