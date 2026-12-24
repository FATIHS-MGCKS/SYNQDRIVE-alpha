import { STEP_UP_ACTION, type StepUpActionCode } from '@modules/iam-mfa/iam-mfa.policy';

/**
 * P5-B2 MA catalog MFA policy for Acquisition Center admin routes.
 * Reads: no step-up metadata (MasterAdminMfaGuard no-op on GET).
 * Mutations (including convert): {@link STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS} per frozen P5-B2 Prospects row.
 */
export const PROSPECTS_MASTER_ADMIN_MFA = {
  CATALOG_MUTATION: STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS,
} as const satisfies Record<string, StepUpActionCode>;