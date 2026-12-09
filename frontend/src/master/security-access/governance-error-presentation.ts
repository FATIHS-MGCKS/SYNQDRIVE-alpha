import type { TranslationKey } from '../../i18n/translations/en';

const GOVERNANCE_ERROR_KEYS: Record<string, TranslationKey> = {
  USER_DELETION_BLOCKED: 'master.securityAccess.userDetail.delete.blocked',
  GLOBAL_ACCOUNT_TRANSITION_BLOCKED: 'master.securityAccess.governance.error.transitionBlocked',
  GLOBAL_ACCOUNT_NOT_ACTIVE: 'master.securityAccess.governance.error.globalNotActive',
  PRIVILEGED_TARGET_POLICY_DENY: 'master.securityAccess.governance.error.privilegedTargetDeny',
  SELF_TARGET_POLICY_DENY: 'master.securityAccess.governance.error.selfTargetDeny',
  IAM_MUTATION_IN_FLIGHT: 'master.securityAccess.governance.error.mutationInFlight',
  IDENTITY_MUTATION_IN_FLIGHT: 'master.securityAccess.governance.error.mutationInFlight',
  IDENTITY_MUTATION_PENDING_UNRESOLVED: 'master.securityAccess.governance.error.pendingUnresolved',
  LAST_EFFECTIVE_ADMIN: 'master.securityAccess.governance.error.lastEffectiveAdmin',
  OPERATION_CONFLICT: 'master.securityAccess.governance.error.operationConflict',
  GOVERNED_REASON_REQUIRED: 'master.securityAccess.governance.error.reasonRequired',
};

export function governanceErrorTranslationKey(code: string | null): TranslationKey | null {
  if (!code) return null;
  return GOVERNANCE_ERROR_KEYS[code] ?? null;
}