import {
  getMasterStepUpRetryOwner,
  masterStepUpDomainMayRetry,
  type MasterStepUpRetryDomain,
} from './master-step-up-retry-scope';

export type MasterMfaStepUpRetryOutcome = {
  retriedOrg: boolean;
  retriedIam: boolean;
  retriedIdentity: boolean;
};

export async function runMasterMfaStepUpSuccessRetries(input: {
  retryOrg: () => Promise<boolean>;
  retryIam: () => Promise<boolean>;
  retryIdentity: () => Promise<boolean>;
  orgHasPending: () => boolean;
  iamHasPending: () => boolean;
  identityHasPending: () => boolean;
  owner?: MasterStepUpRetryDomain | null;
}): Promise<MasterMfaStepUpRetryOutcome> {
  const owner = input.owner ?? getMasterStepUpRetryOwner();
  const tryRetry = async (runner: () => Promise<boolean>) => {
    try {
      return await runner();
    } catch {
      return false;
    }
  };

  const retriedOrg =
    masterStepUpDomainMayRetry('org-patch', owner) && input.orgHasPending()
      ? await tryRetry(input.retryOrg)
      : false;
  const retriedIam =
    masterStepUpDomainMayRetry('org-iam', owner) && input.iamHasPending()
      ? await tryRetry(input.retryIam)
      : false;
  const retriedIdentity =
    masterStepUpDomainMayRetry('identity', owner) && input.identityHasPending()
      ? await tryRetry(input.retryIdentity)
      : false;

  return { retriedOrg, retriedIam, retriedIdentity };
}