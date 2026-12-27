import {
  areNumericDelegationThresholdsConfigured,
  hasOpd02DelegationProfile,
  resolveOwnerApprovedMaxGrantDurationDays,
} from './opd02-free-license.registry';

export const FREE_LICENSE_DENY_CODE = {
  FEATURE_DISABLED: 'FREE_LICENSE_FEATURE_DISABLED',
  DELEGATION_PROFILE_MISSING: 'FREE_LICENSE_DELEGATION_PROFILE_MISSING',
  NUMERIC_THRESHOLDS_NOT_AUTHORIZED: 'FREE_LICENSE_NUMERIC_THRESHOLDS_NOT_AUTHORIZED',
  INDEFINITE_REQUIRES_OWNER_APPROVAL: 'FREE_LICENSE_INDEFINITE_REQUIRES_OWNER_APPROVAL',
  EXCEEDS_DELEGATED_DURATION: 'FREE_LICENSE_EXCEEDS_DELEGATED_DURATION',
  JUSTIFICATION_REQUIRED: 'FREE_LICENSE_JUSTIFICATION_REQUIRED',
  PRODUCT_SCOPE_REQUIRED: 'FREE_LICENSE_PRODUCT_SCOPE_REQUIRED',
  ORG_MISMATCH: 'FREE_LICENSE_ORG_MISMATCH',
  GRANT_NOT_FOUND: 'FREE_LICENSE_GRANT_NOT_FOUND',
  GRANT_NOT_ACTIVE: 'FREE_LICENSE_GRANT_NOT_ACTIVE',
} as const;

export type FreeLicenseDenyCode = (typeof FREE_LICENSE_DENY_CODE)[keyof typeof FREE_LICENSE_DENY_CODE];

export interface EvaluateFreeLicenseGrantPolicyInput {
  actorUserId: string;
  organizationId: string;
  targetOrganizationId: string;
  productKeys: readonly string[];
  justification: string;
  validFrom: Date;
  validTo: Date | null;
  ownerApprovalReference: string | null;
  env?: NodeJS.ProcessEnv;
}

export type FreeLicenseGrantPolicyResult =
  | { allowed: true }
  | { allowed: false; code: FreeLicenseDenyCode; message: string };

export function evaluateFreeLicenseGrantPolicy(
  input: EvaluateFreeLicenseGrantPolicyInput,
): FreeLicenseGrantPolicyResult {
  const env = input.env ?? process.env;

  if (input.targetOrganizationId !== input.organizationId) {
    return {
      allowed: false,
      code: FREE_LICENSE_DENY_CODE.ORG_MISMATCH,
      message: 'Free-license grant organization scope mismatch',
    };
  }

  const justification = input.justification?.trim() ?? '';
  if (justification.length < 8) {
    return {
      allowed: false,
      code: FREE_LICENSE_DENY_CODE.JUSTIFICATION_REQUIRED,
      message: 'Mandatory justification is required for free-license grants',
    };
  }

  const productKeys = input.productKeys.map((key) => key.trim()).filter((key) => key.length > 0);
  if (productKeys.length === 0) {
    return {
      allowed: false,
      code: FREE_LICENSE_DENY_CODE.PRODUCT_SCOPE_REQUIRED,
      message: 'Explicit product scope is required',
    };
  }

  if (!hasOpd02DelegationProfile(input.actorUserId, env)) {
    return {
      allowed: false,
      code: FREE_LICENSE_DENY_CODE.DELEGATION_PROFILE_MISSING,
      message: 'Grant denied — no OPD-02 delegation profile for actor (fail-closed)',
    };
  }

  if (!areNumericDelegationThresholdsConfigured(env)) {
    return {
      allowed: false,
      code: FREE_LICENSE_DENY_CODE.NUMERIC_THRESHOLDS_NOT_AUTHORIZED,
      message: 'Grant denied — numeric delegation thresholds are not Owner-approved (fail-closed)',
    };
  }

  if (input.validTo == null) {
    const ownerRef = input.ownerApprovalReference?.trim() ?? '';
    if (ownerRef.length < 4) {
      return {
        allowed: false,
        code: FREE_LICENSE_DENY_CODE.INDEFINITE_REQUIRES_OWNER_APPROVAL,
        message: 'Indefinite free-license grants require Owner approval reference',
      };
    }
    return { allowed: true };
  }

  const maxDays = resolveOwnerApprovedMaxGrantDurationDays(env)!;
  const durationMs = input.validTo.getTime() - input.validFrom.getTime();
  const durationDays = Math.ceil(durationMs / (24 * 60 * 60 * 1000));
  if (durationDays > maxDays) {
    const ownerRef = input.ownerApprovalReference?.trim() ?? '';
    if (ownerRef.length < 4) {
      return {
        allowed: false,
        code: FREE_LICENSE_DENY_CODE.EXCEEDS_DELEGATED_DURATION,
        message: 'Grant duration exceeds delegated maximum without Owner approval',
      };
    }
  }

  return { allowed: true };
}

/** Free-license markers must never imply paid contract conversion. */
export function assertFreeLicenseDoesNotMutatePaidContract(): void {
  /* Intentionally empty — grant path must not call subscription/Stripe orchestration. */
}