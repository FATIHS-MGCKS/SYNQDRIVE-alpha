import { onMfaStepUpDialogCancelled } from '../lib/mfa-step-up-admission';
import { runMasterMfaStepUpSuccessRetries } from './master-mfa-step-up-orchestration';
import {
  clearMasterStepUpRetryOwner,
  getMasterStepUpRetryOwner,
} from './master-step-up-retry-scope';
import type { MasterIdentityPrivilegedMutations } from './security-access/useMasterIdentityPrivilegedMutations';
import type { useMasterOrganizationIamMutations } from './organizations/useMasterOrganizationIamMutations';

export function applyMasterStepUpOriginInvalidated(): void {
  onMfaStepUpDialogCancelled();
  window.dispatchEvent(new CustomEvent('synqdrive:step-up-settled'));
}

export type MasterMfaDialogCancelInput = {
  clearOrgPatchPending: () => void;
  iamMutations: Pick<ReturnType<typeof useMasterOrganizationIamMutations>, 'clearPending'>;
  identityMutations: Pick<
    MasterIdentityPrivilegedMutations,
    'clearPending' | 'getPendingRetentionKind' | 'hasAmbiguousOutcomeProtected'
  >;
};

/** Production MFA dialog dismiss handler (undispatched STEP_UP only for identity). */
export function handleMasterMfaDialogCancel(input: MasterMfaDialogCancelInput): void {
  onMfaStepUpDialogCancelled();
  const cancelOwner = getMasterStepUpRetryOwner();
  if (cancelOwner === 'org-patch') {
    input.clearOrgPatchPending();
    clearMasterStepUpRetryOwner();
  } else if (cancelOwner === 'org-iam') {
    input.iamMutations.clearPending();
    clearMasterStepUpRetryOwner();
  } else if (cancelOwner === 'identity') {
    if (
      input.identityMutations.getPendingRetentionKind() === 'STEP_UP' &&
      !input.identityMutations.hasAmbiguousOutcomeProtected()
    ) {
      input.identityMutations.clearPending();
    }
    clearMasterStepUpRetryOwner();
  }
  window.dispatchEvent(new CustomEvent('synqdrive:step-up-settled'));
}

export type MasterMfaDialogSuccessInput = {
  retryOrgPatch: () => Promise<boolean>;
  iamMutations: Pick<ReturnType<typeof useMasterOrganizationIamMutations>, 'retryPendingAfterStepUp' | 'hasPending'>;
  identityMutations: Pick<
    MasterIdentityPrivilegedMutations,
    'retryPendingAfterStepUp' | 'hasPending'
  >;
  orgHasPending: () => boolean;
};

export type MasterMfaDialogSuccessResult = {
  retriedOrg: boolean;
  retriedIam: boolean;
  retriedIdentity: boolean;
  ownerAfterRetry: ReturnType<typeof getMasterStepUpRetryOwner>;
  retryErrors: string[];
};

/** Production MFA success continuation — delegates to runMasterMfaStepUpSuccessRetries. */
export async function handleMasterMfaDialogSuccess(
  input: MasterMfaDialogSuccessInput,
  wrapRetry: (runner: () => Promise<boolean>) => Promise<boolean>,
): Promise<MasterMfaDialogSuccessResult> {
  const retryErrors: string[] = [];
  const { retriedOrg, retriedIam, retriedIdentity } = await runMasterMfaStepUpSuccessRetries({
    retryOrg: () => wrapRetry(() => input.retryOrgPatch()),
    retryIam: () => wrapRetry(() => input.iamMutations.retryPendingAfterStepUp()),
    retryIdentity: () => wrapRetry(() => input.identityMutations.retryPendingAfterStepUp()),
    orgHasPending: input.orgHasPending,
    iamHasPending: () => input.iamMutations.hasPending(),
    identityHasPending: () => input.identityMutations.hasPending(),
  });
  const ownerAfterRetry = getMasterStepUpRetryOwner();
  if (retriedOrg && ownerAfterRetry === 'org-patch') clearMasterStepUpRetryOwner();
  else if (retriedIam && ownerAfterRetry === 'org-iam') clearMasterStepUpRetryOwner();
  else if (retriedIdentity && ownerAfterRetry === 'identity') clearMasterStepUpRetryOwner();
  return { retriedOrg, retriedIam, retriedIdentity, ownerAfterRetry, retryErrors };
}