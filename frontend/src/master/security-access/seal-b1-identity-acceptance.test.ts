// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as governanceAdmission from './master-security-governance-admission';
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';
import { useConfirmedOperationId } from './useConfirmedOperationId';

vi.mock('../../lib/mfa', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/mfa')>();
  let n = 0;
  return {
    ...actual,
    newIdempotencyKey: (prefix: string) => `${prefix}-${++n}`,
  };
});

describe('I05–I09 operation identity acceptance', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    stepUpScope.resetMasterStepUpRetryScopeForTests();
    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
      sessionEpoch: 1,
      accessToken: 'access-token',
      principalId: 'principal-1',
      tokenFamily: 'family-1',
    });
    vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
    vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockReturnValue(true);
    vi.spyOn(transport, 'authDispatchIdentityAllowsAmbiguousRetry').mockReturnValue(true);
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValue(
      new Error('[STEP_UP_REQUIRED] MFA'),
    );
  });

  const revokeAll = (key: string) => ({
    kind: 'session-revoke-all' as const,
    action: 'REVOKE_OTHER_USER_SESSIONS' as const,
    drawerGeneration: 1,
    userId: 'u1',
    operationKey: key,
    securityOperationId: key,
  });

  it('I05/I06: two independent revoke-all and MFA-reset arms yield distinct keys', () => {
    const { result: revoke } = renderHook(() => useConfirmedOperationId());
    const { result: mfa } = renderHook(() => useConfirmedOperationId());
    let r1 = '';
    let r2 = '';
    let m1 = '';
    let m2 = '';
    act(() => {
      r1 = revoke.current.arm('sess-revoke-all');
      revoke.current.release();
      r2 = revoke.current.arm('sess-revoke-all');
      m1 = mfa.current.arm('mfa-reset');
      mfa.current.release();
      m2 = mfa.current.arm('mfa-reset');
    });
    expect(r1).not.toBe(r2);
    expect(m1).not.toBe(m2);
  });

  it('I09: second initial dispatch rejected while first pending', async () => {
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: revokeAll('revoke-a'), assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    await expect(
      result.current.runWithStepUp({ op: revokeAll('revoke-b'), assertStillAdmitted: () => true }),
    ).rejects.toThrow('IDENTITY_MUTATION_PENDING_UNRESOLVED');
  });
});