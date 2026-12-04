// @vitest-environment happy-dom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider, translateKey } from '../../i18n/LanguageContext';
import { AppThemeProvider } from '../../context/AppThemeContext';
import { UserDetailDrawer } from './components/UserDetailDrawer';
import { GlobalAccountLifecyclePanel } from './components/GlobalAccountLifecyclePanel';
import { MembershipGovernanceSection } from './components/MembershipGovernanceSection';
import type {
  GovernanceGlobalLifecycleAction,
  GovernanceUserDetailDto,
  GovernanceUserMembershipDto,
} from './types';
import {
  clickButtonContaining,
  confirmOpenPrivilegeDialog,
  dismissOpenPrivilegeDialog,
  sessionFixtures,
  setControlledTextarea,
  userDetailFixture,
  waitForExpect,
} from './components/user-detail-drawer.ui-test-utils';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';
import { resetGovernedDeletionUnresolvedStoreForTests } from './governed-deletion-unresolved-store';
import * as transport from '../../lib/auth-api-transport';
import * as stepUpScope from '../master-step-up-retry-scope';
import { buildSyntheticAccessJwt } from '../../lib/access-jwt-claims';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import {
  admitMfaStepUpChallengeCompletion,
  beginMfaStepUpChallengeAttempt,
  onMfaStepUpDialogOpened,
  resetMfaStepUpAdmissionForTests,
} from '../../lib/mfa-step-up-admission';
import { setStepUpToken } from '../../lib/mfa';

const getUser = vi.hoisted(() => vi.fn());
const listUserSessions = vi.hoisted(() => vi.fn());
const resetUserMfa = vi.hoisted(() => vi.fn());
const revokeAllSessions = vi.hoisted(() => vi.fn());
const deleteUser = vi.hoisted(() => vi.fn());
const deactivateGlobalAccount = vi.hoisted(() => vi.fn());
const assignMembership = vi.hoisted(() => vi.fn());
const inviteMembership = vi.hoisted(() => vi.fn());
const changeMembershipRole = vi.hoisted(() => vi.fn());
const suspendMembership = vi.hoisted(() => vi.fn());
const listOrgRoles = vi.hoisted(() => vi.fn());
const listOperational = vi.hoisted(() => vi.fn());
const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
const toastInfo = vi.hoisted(() => vi.fn());

vi.mock('../../lib/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../lib/api')>();
  return {
    ...mod,
    api: {
      ...mod.api,
      admin: {
        ...mod.api.admin,
        securityAccess: {
          ...mod.api.admin.securityAccess,
          getUser: (...args: unknown[]) => getUser(...args),
          listUserSessions: (...args: unknown[]) => listUserSessions(...args),
          resetUserMfa: (...args: unknown[]) => resetUserMfa(...args),
          revokeAllSessions: (...args: unknown[]) => revokeAllSessions(...args),
          deactivateGlobalAccount: (...args: unknown[]) => deactivateGlobalAccount(...args),
          assignMembership: (...args: unknown[]) => assignMembership(...args),
          inviteMembership: (...args: unknown[]) => inviteMembership(...args),
          changeMembershipRole: (...args: unknown[]) => changeMembershipRole(...args),
          suspendMembership: (...args: unknown[]) => suspendMembership(...args),
          listOrgRoles: (...args: unknown[]) => listOrgRoles(...args),
        },
      },
      organizations: {
        ...mod.api.organizations,
        listOperational: (...args: unknown[]) => listOperational(...args),
      },
      users: {
        ...mod.api.users,
        delete: (...args: unknown[]) => deleteUser(...args),
      },
    },
    getErrorMessage: (_e: unknown, fb: string) => fb,
  };
});

vi.mock('sonner', () => ({
  toast: {
    success: toastSuccess,
    error: toastError,
    info: toastInfo,
  },
}));

vi.mock('../../lib/mfa', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/mfa')>();
  let n = 0;
  return {
    ...actual,
    newIdempotencyKey: (prefix: string) => `${prefix}-key-${++n}`,
  };
});

const onClose = vi.fn();
const MFA_REASON = 'Security incident 01';

let identityMutationsRef: ReturnType<typeof useMasterIdentityPrivilegedMutations> | null = null;
let activeRoot: Root | null = null;

function Harness() {
  const identityMutations = useMasterIdentityPrivilegedMutations();
  identityMutationsRef = identityMutations;
  const [userId, setUserId] = useState<string | null>('user-a');
  return createElement(
    'div',
    null,
    createElement(
      'button',
      { type: 'button', 'data-testid': 'go-a', onClick: () => setUserId('user-a') },
      'Go A',
    ),
    createElement(
      'button',
      { type: 'button', 'data-testid': 'go-b', onClick: () => setUserId('user-b') },
      'Go B',
    ),
    createElement(
      'button',
      { type: 'button', 'data-testid': 'close-drawer', onClick: () => setUserId(null) },
      'Close',
    ),
    createElement(UserDetailDrawer, {
      userId,
      onClose,
      identityMutations,
    }),
  );
}

async function renderHarness() {
  const host = document.createElement('div');
  document.body.appendChild(host);
  activeRoot = createRoot(host);
  await act(async () => {
    activeRoot!.render(
      createElement(
        AppThemeProvider,
        null,
        createElement(LanguageProvider, null, createElement(Harness)),
      ),
    );
  });
  await waitForExpect(() => {
    expect(document.body.textContent).toContain('Display user-a');
    expect(identityMutationsRef).toBeTruthy();
  });
}

async function waitForSessionsReady() {
  await waitForExpect(() => {
    expect(document.body.textContent).toContain('Other user-a');
  });
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

function govMembership(memId: string, orgId: string, orgName: string): GovernanceUserMembershipDto {
  return {
    membershipId: memId,
    organizationId: orgId,
    organizationName: orgName,
    organizationStatus: 'ACTIVE',
    organizationRoleId: 'role-worker',
    role: 'WORKER',
    roleLabel: 'Worker',
    status: 'ACTIVE',
  };
}

function detailWithMemberships(memberships: GovernanceUserMembershipDto[]): GovernanceUserDetailDto {
  return { ...userDetailFixture('user-a', 'Display user-a'), memberships };
}

function MembershipHarnessRoot({ memberships }: { memberships: GovernanceUserMembershipDto[] }) {
  const identityMutations = useMasterIdentityPrivilegedMutations();
  identityMutationsRef = identityMutations;
  const detail = detailWithMemberships(memberships);
  return createElement(MembershipGovernanceSection, {
    userId: 'user-a',
    detail,
    drawerGeneration: 1,
    identityMutations,
    isMutationTargetCurrent: (tid, gen) => tid === 'user-a' && gen === 1,
    onChanged: () => undefined,
  });
}

async function renderMembershipHarness(memberships: GovernanceUserMembershipDto[]) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  activeRoot = root;
  await act(async () => {
    root.render(
      createElement(
        AppThemeProvider,
        null,
        createElement(LanguageProvider, null, createElement(MembershipHarnessRoot, { memberships })),
      ),
    );
  });
  await waitForExpect(() => {
    expect(document.querySelector('[data-testid="membership-governance-section"]')).toBeTruthy();
    expect(identityMutationsRef).toBeTruthy();
  });
  return activeRoot;
}

const mfaAuthUser: AuthUser = {
  id: 'admin-1',
  email: 'a@b.test',
  name: 'Admin',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  organizationName: null,
  permissions: null,
};

function setupMembershipMfaAuth(): void {
  resetMfaStepUpAdmissionForTests();
  stepUpScope.resetMasterStepUpRetryScopeForTests();
  localStorage.clear();
  beginAuthenticatedSession();
  setAuth(buildSyntheticAccessJwt('admin-1', 'fam-a', 't0'), mfaAuthUser);
  vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockImplementation(() => ({
    sessionEpoch: 1,
    accessToken: localStorage.getItem('synqdrive_access_token') ?? 'access-token',
    principalId: 'admin-1',
    tokenFamily: 'fam-a',
  }));
  vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockImplementation((stored) => {
    const current = transport.captureAuthRequestDispatchIdentity();
    return (
      stored.sessionEpoch === current.sessionEpoch &&
      stored.principalId === current.principalId &&
      stored.tokenFamily === current.tokenFamily
    );
  });
  vi.spyOn(transport, 'authDispatchIdentityAllowsAmbiguousRetry').mockImplementation((stored) => {
    const current = transport.captureAuthRequestDispatchIdentity();
    return (
      stored.sessionEpoch === current.sessionEpoch &&
      stored.principalId === current.principalId &&
      stored.tokenFamily === current.tokenFamily
    );
  });
}

function completeMfaForIdentityRetry(): void {
  stepUpScope.claimMasterStepUpRetryOwner('identity');
  const dialogGen = onMfaStepUpDialogOpened();
  const challengeGen = beginMfaStepUpChallengeAttempt();
  const rotated = buildSyntheticAccessJwt('admin-1', 'fam-a', `mfa-${Date.now()}`);
  admitMfaStepUpChallengeCompletion({
    challengeGeneration: challengeGen,
    dialogGenerationAtOpen: dialogGen,
    stepUpToken: 'grant',
    accessToken: rotated,
    user: mfaAuthUser,
  });
  setAuth(rotated, mfaAuthUser);
  setStepUpToken('grant');
}

async function pickSelectOption(comboboxIndex: number, optionText: string) {
  const triggers = document.body.querySelectorAll('[role="combobox"]');
  const trigger = triggers.item(comboboxIndex);
  expect(trigger).toBeTruthy();
  await act(async () => {
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await Promise.resolve();
  });
  await waitForExpect(() => {
    const option = Array.from(document.body.querySelectorAll('[role="option"]')).find((o) =>
      (o.textContent ?? '').includes(optionText),
    );
    expect(option).toBeTruthy();
  });
  const option = Array.from(document.body.querySelectorAll('[role="option"]')).find((o) =>
    (o.textContent ?? '').includes(optionText),
  );
  await act(async () => {
    option!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await Promise.resolve();
  });
}

function doubleClickConfirm(confirmLabel: string) {
  const dialogs = document.body.querySelectorAll('[role="dialog"]');
  const dialog = dialogs.item(dialogs.length - 1);
  const confirmBtn = Array.from(dialog.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === confirmLabel,
  );
  expect(confirmBtn).toBeTruthy();
  act(() => {
    confirmBtn!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    confirmBtn!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  identityMutationsRef = null;
  resetGovernedDeletionUnresolvedStoreForTests();
  stepUpScope.resetMasterStepUpRetryScopeForTests();
  vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
  vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockReturnValue(true);
  vi.spyOn(transport, 'authDispatchIdentityAllowsAmbiguousRetry').mockReturnValue(true);
  vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
    sessionEpoch: 1,
    accessToken: 'test-access',
    principalId: 'test-admin',
    tokenFamily: 'test-family',
  });
  getUser.mockImplementation((id: string) => Promise.resolve(userDetailFixture(id, `Display ${id}`)));
  listUserSessions.mockImplementation((uid: string) => Promise.resolve(sessionFixtures(uid)));
  resetUserMfa.mockResolvedValue(undefined);
  revokeAllSessions.mockResolvedValue(undefined);
  deleteUser.mockResolvedValue(undefined);
  listOperational.mockResolvedValue({
    data: [{ id: 'org-1', companyName: 'Org One', orgStatus: 'ACTIVE' }],
    meta: { totalPages: 1 },
  });
  listOrgRoles.mockResolvedValue({
    data: [{ id: 'role-1', name: 'Admin', organizationId: 'org-1' }],
    meta: { totalPages: 1 },
  });
  assignMembership.mockResolvedValue(undefined);
  inviteMembership.mockResolvedValue(undefined);
  changeMembershipRole.mockResolvedValue(undefined);
});

afterEach(() => {
  activeRoot?.unmount();
  activeRoot = null;
  document.body.innerHTML = '';
});

describe('Harness B — real UserDetailDrawer + identity executor (API boundary only)', () => {
  const revokeConfirm = translateKey('en', 'master.securityAccess.userDetail.revokeAll.confirm').text;
  const mfaConfirm = translateKey('en', 'master.securityAccess.userDetail.mfaReset.confirm').text;
  const deleteConfirm = translateKey('en', 'master.securityAccess.userDetail.delete.confirm').text;
  const blockedCopy = translateKey('en', 'master.securityAccess.userDetail.delete.blocked').text;
  const notFoundCopy = translateKey('en', 'master.securityAccess.userDetail.notFound').text;

  it('I05: two successful revoke-all confirmations dispatch distinct securityOperationId values', async () => {
    await renderHarness();
    await waitForSessionsReady();
    clickButtonContaining('End all other sessions');
    confirmOpenPrivilegeDialog(revokeConfirm);
    await waitForExpect(() => expect(revokeAllSessions).toHaveBeenCalledTimes(1));
    await flushPromises();
    const id1 = revokeAllSessions.mock.calls[0][1]?.securityOperationId;
    expect(id1).toBeTruthy();

    clickButtonContaining('End all other sessions');
    confirmOpenPrivilegeDialog(revokeConfirm);
    await waitForExpect(() => expect(revokeAllSessions).toHaveBeenCalledTimes(2));
    const id2 = revokeAllSessions.mock.calls[1][1]?.securityOperationId;
    expect(id2).toBeTruthy();
    expect(id1).not.toBe(id2);
  });

  it('I06: two successful MFA resets dispatch distinct idempotencyKey values', async () => {
    await renderHarness();
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(1));
    await flushPromises();
    const key1 = resetUserMfa.mock.calls[0][1]?.idempotencyKey;

    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(2));
    const key2 = resetUserMfa.mock.calls[1][1]?.idempotencyKey;
    expect(key1).toBeTruthy();
    expect(key2).toBeTruthy();
    expect(key1).not.toBe(key2);
  });

  it('I07: definitive MFA reset failure then corrected confirmation uses fresh idempotencyKey', async () => {
    resetUserMfa
      .mockRejectedValueOnce(new Error('[PRIVILEGED_TARGET_POLICY_DENY] API error 403'))
      .mockResolvedValueOnce(undefined);
    await renderHarness();
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(1));
    await flushPromises();
    const key1 = resetUserMfa.mock.calls[0][1]?.idempotencyKey;
    dismissOpenPrivilegeDialog();

    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(2));
    const key2 = resetUserMfa.mock.calls[1][1]?.idempotencyKey;
    expect(key1).not.toBe(key2);
  });

  it('I09: competing confirm clicks dispatch revoke-all API at most once', async () => {
    let resolveRevoke!: () => void;
    revokeAllSessions.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveRevoke = resolve;
        }),
    );
    await renderHarness();
    await waitForSessionsReady();
    clickButtonContaining('End all other sessions');
    doubleClickConfirm(revokeConfirm);
    expect(revokeAllSessions).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveRevoke();
      await Promise.resolve();
    });
  });

  it('O04: cancel MFA reset dialog after step-up pending prevents second dispatch', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    await renderHarness();
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(1));
    await flushPromises();
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    dismissOpenPrivilegeDialog();
    await flushPromises();
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
    expect(identityMutationsRef!.getPendingRetentionKind()).toBeNull();

    resetUserMfa.mockResolvedValueOnce(undefined);
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(2));
  });

  it('O05: cancel revoke-all dialog after step-up pending prevents second dispatch', async () => {
    revokeAllSessions.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    await renderHarness();
    await waitForSessionsReady();
    clickButtonContaining('End all other sessions');
    confirmOpenPrivilegeDialog(revokeConfirm);
    await waitForExpect(() => expect(revokeAllSessions).toHaveBeenCalledTimes(1));
    await flushPromises();
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    dismissOpenPrivilegeDialog();
    await flushPromises();
    expect(revokeAllSessions).toHaveBeenCalledTimes(1);

    revokeAllSessions.mockResolvedValueOnce(undefined);
    clickButtonContaining('End all other sessions');
    confirmOpenPrivilegeDialog(revokeConfirm);
    await waitForExpect(() => expect(revokeAllSessions).toHaveBeenCalledTimes(2));
  });

  it('O06: close drawer after step-up pending prevents stale dispatch on reopen', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    await renderHarness();
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(1));

    await act(async () => {
      document.body.querySelector('[data-testid="close-drawer"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
    expect(identityMutationsRef!.getPendingRetentionKind()).toBeNull();

    await act(async () => {
      document.body.querySelector('[data-testid="go-a"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Display user-a'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(resetUserMfa).toHaveBeenCalledTimes(1);

    resetUserMfa.mockResolvedValueOnce(undefined);
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(2));
  });

  it('D10: USER_DELETION_BLOCKED surfaces blocked copy in delete UI', async () => {
    deleteUser.mockRejectedValueOnce(new Error('[USER_DELETION_BLOCKED] API error 400'));
    await renderHarness();
    act(() => (document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).click());
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(deleteConfirm);
    await waitForExpect(() => expect(deleteUser).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(toastError).toHaveBeenCalledWith(blockedCopy),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('D12: not_found detail read shows not-found copy without delete success toast', async () => {
    await renderHarness();
    act(() => (document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).click());
    setControlledTextarea('privilege-reason', MFA_REASON);
    deleteUser.mockRejectedValueOnce(new Error('API error 503'));
    confirmOpenPrivilegeDialog(deleteConfirm);
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="deletion-unknown-outcome"]')).toBeTruthy(),
    );

    getUser.mockImplementation(async () => {
      throw new Error('API error 404');
    });
    await act(async () => {
      (document.querySelector('[data-testid="deletion-reconcile-refresh"]') as HTMLButtonElement).click();
      await Promise.resolve();
    });
    await waitForExpect(() => expect(toastInfo).toHaveBeenCalled());
    expect(toastSuccess).not.toHaveBeenCalledWith(
      translateKey('en', 'master.securityAccess.userDetail.delete.success').text,
    );

    getUser.mockResolvedValueOnce(null as unknown as ReturnType<typeof userDetailFixture>);
    await act(async () => {
      (document.querySelector('[data-testid="deletion-reconcile-refresh"]') as HTMLButtonElement).click();
      await Promise.resolve();
    });

    getUser.mockImplementation((id: string) => {
      if (id === 'user-a') {
        return Promise.resolve({ ...userDetailFixture(id, `Display ${id}`), id: 'user-stale' } as ReturnType<
          typeof userDetailFixture
        >);
      }
      return Promise.resolve(userDetailFixture(id, `Display ${id}`));
    });
    await act(async () => {
      (document.querySelector('[data-testid="close-drawer"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
      await Promise.resolve();
    });
    await act(async () => {
      document.body.querySelector('[data-testid="go-a"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => {
      expect(document.body.textContent).toContain('USER_DETAIL_IDENTITY_MISMATCH');
    });
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('O01: cancel global lifecycle dialog after step-up pending prevents second dispatch', async () => {
    const detail = {
      ...userDetailFixture('user-a', 'Display user-a'),
      globalAccountLifecycle: {
        ...userDetailFixture('user-a', 'Display user-a').globalAccountLifecycle!,
        lifecycleActionsPermitted: ['GLOBAL_DEACTIVATE'] as GovernanceGlobalLifecycleAction[],
        organizationAccessUsable: true,
      },
    };
    deactivateGlobalAccount.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    await renderHarness();
    const panelHost = document.createElement('div');
    document.body.appendChild(panelHost);
    const panelRoot = createRoot(panelHost);
    await act(async () => {
      panelRoot.render(
        createElement(
          AppThemeProvider,
          null,
          createElement(
            LanguageProvider,
            null,
            createElement(GlobalAccountLifecyclePanel, {
              userId: 'user-a',
              detail,
              drawerGeneration: 1,
              identityMutations: identityMutationsRef!,
              isMutationTargetCurrent: (tid, gen) => tid === 'user-a' && gen === 1,
              onChanged: () => undefined,
            }),
          ),
        ),
      );
    });
  const deactivateAction = translateKey('en', 'master.securityAccess.governance.global.deactivate.action').text;
  const deactivateConfirm = translateKey('en', 'master.securityAccess.governance.global.deactivate.confirm').text;
    clickButtonContaining(deactivateAction);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(deactivateConfirm);
    await waitForExpect(() => expect(deactivateGlobalAccount).toHaveBeenCalledTimes(1));
    dismissOpenPrivilegeDialog();
    await flushPromises();
    expect(deactivateGlobalAccount).toHaveBeenCalledTimes(1);
    panelRoot.unmount();
  });

  it('O07: late MFA reset response cannot apply to user B after confirm on A', async () => {
    let resolveMfa!: () => void;
    resetUserMfa.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveMfa = resolve;
        }),
    );
    await renderHarness();
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await act(async () => {
      document.body.querySelector('[data-testid="go-b"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Display user-b'));
    await act(async () => {
      resolveMfa();
      await Promise.resolve();
    });
    expect(resetUserMfa).toHaveBeenCalledWith('user-a', expect.any(Object));
    expect(document.body.textContent).toContain('Display user-b');
  });

  it('I08 assign: step-up pending survives loading then MFA retry dispatches same payload', async () => {
    setupMembershipMfaAuth();
    assignMembership.mockReset();
    assignMembership.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA')).mockResolvedValueOnce({ ok: true });
    const assignAction = translateKey('en', 'master.securityAccess.governance.membership.assign.action').text;
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    let resolveRoles!: () => void;
    listOrgRoles.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRoles = () =>
            resolve({
              data: [{ id: 'role-1', name: 'Admin', organizationId: 'org-1' }],
              meta: { totalPages: 1 },
            });
        }),
    );
    await renderMembershipHarness([]);
    clickButtonContaining(assignAction);
    await waitForExpect(() => expect(listOperational).toHaveBeenCalled());
    await pickSelectOption(0, 'Org One');
    await act(async () => {
      resolveRoles();
      await Promise.resolve();
    });
    clickButtonContaining(confirmLabel);
    await waitForExpect(() => expect(assignMembership).toHaveBeenCalledTimes(1));
    await flushPromises();
    const idKey = assignMembership.mock.calls[0][1]?.idempotencyKey;
    expect(idKey).toBeTruthy();
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    await flushPromises();
    expect(identityMutationsRef!.getPendingOp()?.operationKey).toBe(idKey);
    completeMfaForIdentityRetry();
    await act(async () => {
      await identityMutationsRef!.retryPendingAfterStepUp();
    });
    expect(assignMembership).toHaveBeenCalledTimes(2);
    expect(assignMembership.mock.calls[1][1]).toEqual(assignMembership.mock.calls[0][1]);
    expect(identityMutationsRef!.hasPending()).toBe(false);
    activeRoot?.unmount();
    activeRoot = null;
  });

  it('I08 invite: step-up then MFA retry keeps invite payload identity', async () => {
    setupMembershipMfaAuth();
    inviteMembership.mockReset();
    inviteMembership.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA')).mockResolvedValueOnce({ ok: true });
    const inviteAction = translateKey('en', 'master.securityAccess.governance.membership.invite.action').text;
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    await renderMembershipHarness([]);
    clickButtonContaining(inviteAction);
    await waitForExpect(() => expect(listOperational).toHaveBeenCalled());
    await pickSelectOption(0, 'Org One');
    await waitForExpect(() => expect(listOrgRoles).toHaveBeenCalled());
    clickButtonContaining(confirmLabel);
    await waitForExpect(() => expect(inviteMembership).toHaveBeenCalledTimes(1));
    await flushPromises();
    const payload = inviteMembership.mock.calls[0][1];
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    completeMfaForIdentityRetry();
    await act(async () => {
      await identityMutationsRef!.retryPendingAfterStepUp();
    });
    expect(inviteMembership).toHaveBeenCalledTimes(2);
    expect(inviteMembership.mock.calls[1][1]).toEqual(payload);
    activeRoot?.unmount();
    activeRoot = null;
  });

  it('I08 role change: step-up then MFA retry keeps membership target and role payload', async () => {
    setupMembershipMfaAuth();
    changeMembershipRole.mockReset();
    changeMembershipRole
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });
    const roleAction = translateKey('en', 'master.securityAccess.governance.roleChange.action').text;
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    await renderMembershipHarness([govMembership('mem-a', 'org-a', 'Org A')]);
    const row = document.querySelector('[data-testid="membership-row-mem-a"]')!;
    act(() =>
      Array.from(row.querySelectorAll('button'))
        .find((b) => (b.textContent ?? '').includes(roleAction))!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    await waitForExpect(() => expect(listOrgRoles).toHaveBeenCalled());
    await pickSelectOption(0, 'Admin');
    clickButtonContaining(confirmLabel);
    await waitForExpect(() => expect(changeMembershipRole).toHaveBeenCalledTimes(1));
    await flushPromises();
    expect(changeMembershipRole.mock.calls[0][1]).toBe('mem-a');
    const payload = changeMembershipRole.mock.calls[0][2];
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    completeMfaForIdentityRetry();
    await act(async () => {
      await identityMutationsRef!.retryPendingAfterStepUp();
    });
    expect(changeMembershipRole).toHaveBeenCalledTimes(2);
    expect(changeMembershipRole.mock.calls[1][1]).toBe('mem-a');
    expect(changeMembershipRole.mock.calls[1][2]).toEqual(payload);
    activeRoot?.unmount();
    activeRoot = null;
  });

  it('O02 assign cancel: STEP_UP pending cleared; retry dispatches zero additional API calls', async () => {
    setupMembershipMfaAuth();
    assignMembership.mockReset();
    assignMembership.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const assignAction = translateKey('en', 'master.securityAccess.governance.membership.assign.action').text;
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    await renderMembershipHarness([]);
    clickButtonContaining(assignAction);
    await waitForExpect(() => document.body.querySelectorAll('[role="combobox"]').length >= 1);
    await pickSelectOption(0, 'Org One');
    await waitForExpect(() => expect(listOrgRoles).toHaveBeenCalled());
    clickButtonContaining(confirmLabel);
    await waitForExpect(() => expect(assignMembership).toHaveBeenCalledTimes(1));
    await flushPromises();
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    clickButtonContaining(translateKey('en', 'master.securityAccess.common.cancel').text);
    await flushPromises();
    expect(assignMembership).toHaveBeenCalledTimes(1);
    completeMfaForIdentityRetry();
    const retried = await identityMutationsRef!.retryPendingAfterStepUp();
    expect(retried).toBe(false);
    expect(assignMembership).toHaveBeenCalledTimes(1);
    activeRoot?.unmount();
    activeRoot = null;
  });

  it('O02 invite cancel: STEP_UP pending cleared; continuation dispatches zero additional API calls', async () => {
    setupMembershipMfaAuth();
    inviteMembership.mockReset();
    inviteMembership.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const inviteAction = translateKey('en', 'master.securityAccess.governance.membership.invite.action').text;
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    await renderMembershipHarness([]);
    clickButtonContaining(inviteAction);
    await pickSelectOption(0, 'Org One');
    await waitForExpect(() => expect(listOrgRoles).toHaveBeenCalled());
    clickButtonContaining(confirmLabel);
    await waitForExpect(() => expect(inviteMembership).toHaveBeenCalledTimes(1));
    await flushPromises();
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    clickButtonContaining(translateKey('en', 'master.securityAccess.common.cancel').text);
    await flushPromises();
    completeMfaForIdentityRetry();
    expect(await identityMutationsRef!.retryPendingAfterStepUp()).toBe(false);
    expect(inviteMembership).toHaveBeenCalledTimes(1);
    activeRoot?.unmount();
    activeRoot = null;
  });

  it('O02: cancel membership suspend dialog after step-up pending prevents second dispatch', async () => {
    suspendMembership.mockReset();
    suspendMembership.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const suspendAction = translateKey('en', 'master.securityAccess.governance.membership.suspend.action').text;
    const suspendConfirm = translateKey('en', 'master.securityAccess.common.confirm').text;
    await renderMembershipHarness([govMembership('mem-a', 'org-a', 'Org A')]);
    const row = document.querySelector('[data-testid="membership-row-mem-a"]')!;
    const suspendBtn = Array.from(row.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes(suspendAction),
    );
    act(() => suspendBtn!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    setControlledTextarea('privilege-reason', 'Governed suspend reason 01');
    confirmOpenPrivilegeDialog(suspendConfirm);
    await waitForExpect(() => expect(suspendMembership).toHaveBeenCalledTimes(1));
    dismissOpenPrivilegeDialog();
    await flushPromises();
    expect(suspendMembership).toHaveBeenCalledTimes(1);
    activeRoot?.unmount();
    activeRoot = null;
  });

  it('O03: switching membership role-change target denies old continuation and blocks retarget dispatch', async () => {
    setupMembershipMfaAuth();
    changeMembershipRole.mockReset();
    changeMembershipRole
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });
    const roleAction = translateKey('en', 'master.securityAccess.governance.roleChange.action').text;
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    const memberships = [
      govMembership('mem-a', 'org-a', 'Org A'),
      govMembership('mem-b', 'org-b', 'Org B'),
    ];
    await renderMembershipHarness(memberships);
    const rowA = document.querySelector('[data-testid="membership-row-mem-a"]')!;
    const buttonsA = Array.from(rowA.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes(roleAction),
    );
    expect(buttonsA).toBeTruthy();
    act(() => buttonsA!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await waitForExpect(() => expect(listOrgRoles).toHaveBeenCalled());
    await waitForExpect(() => document.body.querySelectorAll('[role="combobox"]').length >= 1);
    await pickSelectOption(0, 'Admin');
    clickButtonContaining(confirmLabel);
    await waitForExpect(() => expect(changeMembershipRole).toHaveBeenCalledTimes(1));
    await flushPromises();
    expect(changeMembershipRole.mock.calls[0][1]).toBe('mem-a');
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    const rowB = document.querySelector('[data-testid="membership-row-mem-b"]')!;
    const buttonsB = Array.from(rowB.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes(roleAction),
    );
    act(() => buttonsB!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await waitForExpect(() => document.body.querySelectorAll('[role="combobox"]').length >= 1);
    completeMfaForIdentityRetry();
    await act(async () => {
      await expect(identityMutationsRef!.retryPendingAfterStepUp()).rejects.toThrow('IDENTITY_ADMISSION_STALE');
    });
    expect(changeMembershipRole).toHaveBeenCalledTimes(1);
    expect(identityMutationsRef!.hasPending()).toBe(false);
    const memAIdKey = changeMembershipRole.mock.calls[0][2]?.idempotencyKey;
    expect(memAIdKey).toBeTruthy();
    await pickSelectOption(0, 'Admin');
    clickButtonContaining(confirmLabel);
    await waitForExpect(() => expect(changeMembershipRole).toHaveBeenCalledTimes(2));
    await flushPromises();
    expect(changeMembershipRole.mock.calls[1][1]).toBe('mem-b');
    expect(changeMembershipRole.mock.calls[0][1]).toBe('mem-a');
    const memBIdKey = changeMembershipRole.mock.calls[1][2]?.idempotencyKey;
    expect(memBIdKey).toBeTruthy();
    expect(memBIdKey).not.toBe(memAIdKey);
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    completeMfaForIdentityRetry();
    await act(async () => {
      expect(await identityMutationsRef!.retryPendingAfterStepUp()).toBe(true);
    });
    expect(changeMembershipRole).toHaveBeenCalledTimes(3);
    expect(changeMembershipRole.mock.calls[2][1]).toBe('mem-b');
    expect(changeMembershipRole.mock.calls[2][2]).toEqual(changeMembershipRole.mock.calls[1][2]);
    expect(changeMembershipRole.mock.calls[2][1]).not.toBe('mem-a');
    expect(identityMutationsRef!.hasPending()).toBe(false);
    activeRoot?.unmount();
    activeRoot = null;
  });

  it('O08: close and reopen MFA dialog requires fresh confirmation origin', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    await renderHarness();
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(1));
    await flushPromises();
    expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP');
    dismissOpenPrivilegeDialog();
    await flushPromises();
    resetUserMfa.mockResolvedValueOnce(undefined);
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(2));
  });
});