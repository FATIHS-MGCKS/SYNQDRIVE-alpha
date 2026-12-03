// @vitest-environment happy-dom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider, translateKey } from '../../../i18n/LanguageContext';
import { AppThemeProvider } from '../../../context/AppThemeContext';
import { UserDetailDrawer } from './UserDetailDrawer';
import {
  clickButtonContaining,
  confirmOpenPrivilegeDialog,
  sessionFixtures,
  setControlledTextarea,
  userDetailFixture,
  waitForExpect,
} from './user-detail-drawer.ui-test-utils';

vi.mock('../../../lib/mfa', () => ({
  newIdempotencyKey: (prefix: string) => `${prefix}-idempotency-key`,
}));
import { renderHook } from '../../../test/renderHook';
import { useMasterIdentityPrivilegedMutations } from '../useMasterIdentityPrivilegedMutations';
import {
  getUnresolvedGovernedDeletion,
  resetGovernedDeletionUnresolvedStoreForTests,
} from '../governed-deletion-unresolved-store';
import * as transport from '../../../lib/auth-api-transport';

const getUser = vi.fn();
const listUserSessions = vi.fn();
const deleteUser = vi.fn();
const onClose = vi.fn();

vi.mock('../../../lib/api', () => ({
  api: {
    admin: {
      securityAccess: {
        getUser: (...args: unknown[]) => getUser(...args),
        listUserSessions: (...args: unknown[]) => listUserSessions(...args),
      },
    },
    users: {
      delete: (...args: unknown[]) => deleteUser(...args),
    },
  },
  getErrorMessage: (_e: unknown, fb: string) => fb,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

let identityMutations: ReturnType<typeof useMasterIdentityPrivilegedMutations>;
let activeRoot: Root | null = null;

function Harness() {
  const [userId, setUserId] = useState<string | null>('user-a');
  return createElement(
    'div',
    null,
    createElement(
      'button',
      { type: 'button', 'data-testid': 'go-b', onClick: () => setUserId('user-b') },
      'Go B',
    ),
    createElement(
      'button',
      { type: 'button', 'data-testid': 'go-a', onClick: () => setUserId('user-a') },
      'Go A',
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

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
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
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
  resetGovernedDeletionUnresolvedStoreForTests();
  vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
  vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockReturnValue(true);
  vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
    sessionEpoch: 1,
    accessToken: 'test-access',
    principalId: 'test-admin',
    tokenFamily: 'test-family',
  });
  const hook = renderHook(() => useMasterIdentityPrivilegedMutations());
  identityMutations = hook.result.current;
  getUser.mockResolvedValue(userDetailFixture('user-a', 'Display user-a'));
  listUserSessions.mockImplementation((uid: string) => Promise.resolve(sessionFixtures(uid)));
  deleteUser.mockRejectedValueOnce(new Error('API error 503'));
});

afterEach(() => {
  activeRoot?.unmount();
  activeRoot = null;
  document.body.innerHTML = '';
  vi.clearAllMocks();
});

describe('SEAL-B1 governed deletion (D01–D14 subset)', () => {
  const MFA_REASON = 'Security incident 01';

  it('D01: dispatched delete followed by ambiguous transport records unresolved and blocks replay', async () => {
    await renderHarness();
    act(() => (document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).click());
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.delete.confirm').text);
    await waitForExpect(() => {
      expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy();
    });
    expect(deleteUser).toHaveBeenCalledTimes(1);
    expect(deleteUser).toHaveBeenCalledWith('user-a', MFA_REASON);
    const btn = document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    deleteUser.mockReset();
    act(() => btn.click());
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('D03: failed reconciliation read preserves unknown outcome', async () => {
    await renderHarness();
    act(() => (document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).click());
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.delete.confirm').text);
    await waitForExpect(() => expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy());
    getUser.mockRejectedValueOnce(new Error('network'));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="deletion-reconcile-refresh"]')).toBeTruthy(),
    );
    await act(async () => {
      (document.querySelector('[data-testid="deletion-reconcile-refresh"]') as HTMLButtonElement).click();
      await Promise.resolve();
    });
    await waitForExpect(() => expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy());
    await waitForExpect(() => {
      const btn = document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });
  });

  it('D04: successful reconciliation read does not clear unresolved unknown outcome', async () => {
    await renderHarness();
    act(() => (document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).click());
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.delete.confirm').text);
    await waitForExpect(() => expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy());
    getUser.mockResolvedValue(userDetailFixture('user-a', 'Display user-a'));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="deletion-reconcile-refresh"]')).toBeTruthy(),
    );
    await act(async () => {
      (document.querySelector('[data-testid="deletion-reconcile-refresh"]') as HTMLButtonElement).click();
      await Promise.resolve();
    });
    await waitForExpect(() => expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy());
  });

  it('D06: close/reopen same user retains unresolved protection', async () => {
    await renderHarness();
    act(() => (document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).click());
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.delete.confirm').text);
    await waitForExpect(() => expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy());
    await act(async () => {
      document.body.querySelector('[data-testid="close-drawer"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await act(async () => {
      document.body.querySelector('[data-testid="go-a"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Display user-a'));
    expect((document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).disabled).toBe(true);
  });

  it(
    'D05: deferred reconciliation for user A cannot affect user B when stale response arrives',
    async () => {
    await renderHarness();
    act(() => (document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).click());
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.delete.confirm').text);
    await waitForExpect(() => expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy());
  let resolveAReconcile!: (v: unknown) => void;
  let deferAReads = false;
  getUser.mockImplementation((uid: string) => {
    if (uid === 'user-a' && deferAReads) {
      return new Promise((resolve) => {
        resolveAReconcile = resolve;
      });
    }
    return Promise.resolve(userDetailFixture(uid, `Display ${uid}`));
  });
  await waitForExpect(() =>
    expect(document.querySelector('[data-testid="deletion-reconcile-refresh"]')).toBeTruthy(),
  );
  deferAReads = true;
  await act(async () => {
    (document.querySelector('[data-testid="deletion-reconcile-refresh"]') as HTMLButtonElement).click();
    await Promise.resolve();
  });
  await act(async () => {
    document.body.querySelector('[data-testid="go-b"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await Promise.resolve();
  });
    await waitForExpect(() => expect(document.body.textContent).toContain('Display user-b'));
  expect(getUnresolvedGovernedDeletion('user-b')).toBeFalsy();
  const deleteBtnB = document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement | null;
  expect(deleteBtnB?.disabled).not.toBe(true);
  resolveAReconcile(userDetailFixture('user-a', 'Display user-a'));
    deferAReads = false;
    await flushPromises();
    await waitForExpect(() => expect(document.body.textContent).toContain('Display user-b'));
  expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy();
  await act(async () => {
    document.body.querySelector('[data-testid="go-a"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await Promise.resolve();
  });
    await waitForExpect(() => expect(document.body.textContent).toContain('Display user-a'));
    expect((document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).disabled).toBe(true);
  expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy();
    },
    15_000,
  );

  it('D07: unresolved protection is isolated per user', async () => {
    await renderHarness();
    act(() => (document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement).click());
    setControlledTextarea('privilege-reason', MFA_REASON);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.delete.confirm').text);
    await waitForExpect(() => expect(getUnresolvedGovernedDeletion('user-a')).toBeTruthy());
    getUser.mockResolvedValue(userDetailFixture('user-b', 'Display user-b'));
    await act(async () => {
      document.body.querySelector('[data-testid="go-b"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Display user-b'));
    const btnB = document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement;
    expect(btnB.disabled).toBe(false);
    getUser.mockResolvedValue(userDetailFixture('user-a', 'Display user-a'));
    await act(async () => {
      document.body.querySelector('[data-testid="go-a"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    const btnA = document.querySelector('[data-testid="user-detail-delete"]') as HTMLButtonElement;
    expect(btnA.disabled).toBe(true);
  });
});