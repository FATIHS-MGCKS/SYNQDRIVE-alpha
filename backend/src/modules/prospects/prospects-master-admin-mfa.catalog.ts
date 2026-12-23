import { STEP_UP_ACTION, type StepUpActionCode } from '@modules/iam-mfa/iam-mfa.policy';

/**
 * P5-B2 MA catalog MFA policy for Acquisition Center admin routes.
 * Reads: no step-up metadata (MasterAdminMfaGuard no-op on GET).
 * Mutations: {@link STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS} except org linkage.
 */
export const PROSPECTS_MASTER_ADMIN_MFA = {
  CATALOG_MUTATION: STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS,
  ORGANIZATION_LINK: STEP_UP_ACTION.MASTER_ORGANIZATION,
} as const satisfies Record<string, StepUpActionCode>;