export type MasterStepUpRetryDomain = 'org-patch' | 'org-iam' | 'identity';

let activeRetryDomain: MasterStepUpRetryDomain | null = null;

export function resetMasterStepUpRetryScopeForTests(): void {
  activeRetryDomain = null;
}

/** Last privileged mutation that retained pending owns the MFA retry. */
export function claimMasterStepUpRetryOwner(domain: MasterStepUpRetryDomain): boolean {
  if (activeRetryDomain !== null && activeRetryDomain !== domain) {
    return false;
  }
  activeRetryDomain = domain;
  return true;
}

/** Step-up UI event — same admission contract as mutation claims (no direct owner overwrite). */
export function bindMasterStepUpRetryOwnerFromStepUpAction(action: string | undefined): boolean {
  if (action === 'MASTER_USER_MANAGEMENT') {
    return claimMasterStepUpRetryOwner('identity');
  }
  return true;
}

export function getMasterStepUpRetryOwner(): MasterStepUpRetryDomain | null {
  return activeRetryDomain;
}

export function clearMasterStepUpRetryOwner(): void {
  activeRetryDomain = null;
}

export function masterStepUpDomainMayRetry(
  domain: MasterStepUpRetryDomain,
  owner: MasterStepUpRetryDomain | null,
): boolean {
  if (owner == null) return false;
  return owner === domain;
}