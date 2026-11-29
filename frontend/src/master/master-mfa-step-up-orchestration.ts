import {
  getMasterStepUpRetryOwner,
  masterStepUpDomainMayRetry,
  type MasterStepUpRetryDomain,
} from './master-step-up-retry-scope';

let mfaStepUpSuccessRetryInFlight = false;

export function resetMasterMfaStepUpSuccessRetryInFlightForTests(): void {
  mfaStepUpSuccessRetryInFlight = false;
}

export type MasterMfaStepUpRetryOutcome = {
  retriedOrg: boolean;
  retriedIam: boolean;
  retriedIdentity: boolean;
};

function solePendingDomain(input: {
  orgHasPending: () => boolean;
  iamHasPending: () => boolean;
  identityHasPending: () => boolean;
}): MasterStepUpRetryDomain | null {
  const pending: MasterStepUpRetryDomain[] = [];
  if (input.orgHasPending()) pending.push('org-patch');
  if (input.iamHasPending()) pending.push('org-iam');
  if (input.identityHasPending()) pending.push('identity');
  if (pending.length !== 1) return null;
  return pending[0]!;
}

export async function runMasterMfaStepUpSuccessRetries(input: {
  retryOrg: () => Promise<boolean>;
  retryIam: () => Promise<boolean>;
  retryIdentity: () => Promise<boolean>;
  orgHasPending: () => boolean;
  iamHasPending: () => boolean;
  identityHasPending: () => boolean;
  owner?: MasterStepUpRetryDomain | null;
}): Promise<MasterMfaStepUpRetryOutcome> {
  if (mfaStepUpSuccessRetryInFlight) {
    return { retriedOrg: false, retriedIam: false, retriedIdentity: false };
  }
  mfaStepUpSuccessRetryInFlight = true;
  try {
    const owner = input.owner ?? getMasterStepUpRetryOwner();
    const tryRetry = async (runner: () => Promise<boolean>) => {
      try {
        return await runner();
      } catch {
        return false;
      }
    };

    const effectiveOwner = owner ?? solePendingDomain(input);

    const retriedOrg =
    effectiveOwner === 'org-patch' &&
    input.orgHasPending() &&
    masterStepUpDomainMayRetry('org-patch', effectiveOwner)
      ? await tryRetry(input.retryOrg)
      : false;
  const retriedIam =
    effectiveOwner === 'org-iam' &&
    input.iamHasPending() &&
    masterStepUpDomainMayRetry('org-iam', effectiveOwner)
      ? await tryRetry(input.retryIam)
      : false;
    const retriedIdentity =
      effectiveOwner === 'identity' &&
      input.identityHasPending() &&
      masterStepUpDomainMayRetry('identity', effectiveOwner)
        ? await tryRetry(input.retryIdentity)
        : false;

    return { retriedOrg, retriedIam, retriedIdentity };
  } finally {
    mfaStepUpSuccessRetryInFlight = false;
  }
}