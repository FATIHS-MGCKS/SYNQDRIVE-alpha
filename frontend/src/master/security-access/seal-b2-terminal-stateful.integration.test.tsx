// @vitest-environment happy-dom
import { act, createElement, useCallback, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider, translateKey } from '../../i18n/LanguageContext';
import { AppThemeProvider } from '../../context/AppThemeContext';
import { UserDetailDrawer } from './components/UserDetailDrawer';
import { SecurityUsersTab } from './tabs/SecurityUsersTab';
import {
  clickButtonContaining,
  confirmOpenPrivilegeDialog,
  setControlledTextarea,
  userDetailFixture,
  waitForExpect,
} from './components/user-detail-drawer.ui-test-utils';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';
import type { AuthoritativeUsersListReadResult } from './security-access-read-result';
import type {
  GovernanceGlobalLifecycleAction,
  GovernanceUserDetailDto,
  GovernanceUserMembershipDto,
} from './types';
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
import { buildSyntheticAccessJwt } from '../../lib/access-jwt-claims';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import { resetMfaStepUpAdmissionForTests } from '../../lib/mfa-step-up-admission';

const getUser = vi.hoisted(() => vi.fn());
const listUsers = vi.hoisted(() => vi.fn());
const reactivateMembership = vi.hoisted(() => vi.fn());
const deactivateGlobalAccount = vi.hoisted(() => vi.fn());
const suspendGlobalAccount = vi.hoisted(() => vi.fn());
const reactivateGlobalAccount = vi.hoisted(() => vi.fn());
const listUserSessions = vi.hoisted(() => vi.fn());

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
          getUser: (...a: unknown[]) => getUser(...a),
          listUsers: (...a: unknown[]) => listUsers(...a),
          listUserSessions: (...a: unknown[]) => listUserSessions(...a),
          reactivateMembership: (...a: unknown[]) => reactivateMembership(...a),
          deactivateGlobalAccount: (...a: unknown[]) => deactivateGlobalAccount(...a),
          suspendGlobalAccount: (...a: unknown[]) => suspendGlobalAccount(...a),
          reactivateGlobalAccount: (...a: unknown[]) => reactivateGlobalAccount(...a),
        },
      },
    },
    getErrorMessage: (_e: unknown, fb: string) => fb,
  };
});

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('../../lib/mfa', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/mfa')>();
  let n = 0;
  return { ...actual, newIdempotencyKey: (prefix: string) => `${prefix}-key-${++n}` };
});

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

function setupAuth(): void {
  resetMfaStepUpAdmissionForTests();
  stepUpScope.resetMasterStepUpRetryScopeForTests();
  localStorage.clear();
  beginAuthenticatedSession();
  setAuth(buildSyntheticAccessJwt('admin-1', 'fam-a', 't0'), mfaAuthUser);
  vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
    sessionEpoch: 1,
    accessToken: 't',
    principalId: 'admin-1',
    tokenFamily: 'fam-a',
  });
  vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockReturnValue(true);
  vi.spyOn(transport, 'authDispatchIdentityAllowsAmbiguousRetry').mockReturnValue(true);
  vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
}

function mem(memId: string, status: 'SUSPENDED' | 'ACTIVE'): GovernanceUserMembershipDto {
  return {
    membershipId: memId,
    organizationId: 'org-1',
    organizationName: 'Org One',
    organizationStatus: 'ACTIVE',
    organizationRoleId: 'role-1',
    role: 'WORKER',
    roleLabel: 'Worker',
    status,
  };
}

let identityMutationsRef: ReturnType<typeof useMasterIdentityPrivilegedMutations> | null = null;
let listRefreshRef: (() => Promise<AuthoritativeUsersListReadResult>) | null = null;
let activeRoot: Root | null = null;

describe('SEAL-B2 terminal stateful acceptance', () => {
  beforeEach(() => {
    setupAuth();
    getUser.mockReset();
    listUsers.mockReset();
    reactivateMembership.mockReset();
    listUserSessions.mockResolvedValue([]);
    listUsers.mockResolvedValue({ data: [], meta: { totalPages: 1, total: 0 } });
  });

  afterEach(() => {
    activeRoot?.unmount();
    activeRoot = null;
    document.body.innerHTML = '';
    identityMutationsRef = null;
    listRefreshRef = null;
  });

  it('F32: membership mutation then failed authoritative GET shows recovery and read-only retry updates UI once', async () => {
    const suspendedDetail: GovernanceUserDetailDto = {
      ...userDetailFixture('user-a', 'User A'),
      memberships: [mem('mem-s', 'SUSPENDED')],
    };
    let failNextRead = false;
    let serveActive = false;
    getUser.mockImplementation(async () => {
      if (failNextRead) {
        failNextRead = false;
        throw new Error('authoritative read failed');
      }
      if (serveActive) {
        return { ...suspendedDetail, memberships: [mem('mem-s', 'ACTIVE')] };
      }
      return suspendedDetail;
    });
    reactivateMembership.mockImplementation(async () => {
      failNextRead = true;
      return { ok: true };
    });
    const listRefresh = vi.fn(async () => ({ status: 'success' as const }));

    function Harness() {
      const identityMutations = useMasterIdentityPrivilegedMutations();
      identityMutationsRef = identityMutations;
      return createElement(UserDetailDrawer, {
        userId: 'user-a',
        onClose: () => undefined,
        identityMutations,
        onUsersListRefresh: listRefresh,
      });
    }

    const host = document.createElement('div');
    document.body.appendChild(host);
    activeRoot = createRoot(host);
    await act(async () => {
      activeRoot!.render(
        createElement(AppThemeProvider, null, createElement(LanguageProvider, null, createElement(Harness))),
      );
    });
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-s"]')).toBeTruthy());
    clickButtonContaining(
      translateKey('en', 'master.securityAccess.governance.membership.reactivate.action').text,
    );
    await waitForExpect(() => expect(document.body.querySelector('[role="dialog"]')).toBeTruthy());
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() => expect(reactivateMembership).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeTruthy(),
    );
    expect(document.querySelector('[data-testid="detail-authoritative-stale-banner"]')).toBeTruthy();
    serveActive = true;
    await act(async () => {
      document.querySelector('[data-testid="read-refresh-retry-only"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="membership-row-mem-s"]')?.textContent).toMatch(/ACTIVE/i),
    );
    expect(reactivateMembership).toHaveBeenCalledTimes(1);
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeFalsy(),
    );
  }, 20000);

  it('F31: users list refresh preserves search query without remounting tab', async () => {
    listUsers.mockImplementation(async (query: { search?: string }) => ({
      data: [{ id: 'u1', name: 'Found', email: 'f@test', mfaState: 'ENABLED', attentionCodes: [], accountState: 'ACTIVE', platformRole: null, role: 'Worker', lastActive: '2024-01-01' }],
      meta: { totalPages: 1, total: 1 },
      _q: query.search,
    }));
    function TabHost() {
      const register = useCallback((fn: (() => Promise<AuthoritativeUsersListReadResult>) | null) => {
        listRefreshRef = fn;
      }, []);
      return createElement(SecurityUsersTab, {
        variant: 'users',
        onOpenUser: () => undefined,
        registerListRefresh: register,
      });
    }

    const host = document.createElement('div');
    document.body.appendChild(host);
    activeRoot = createRoot(host);
    await act(async () => {
      activeRoot!.render(
        createElement(AppThemeProvider, null, createElement(LanguageProvider, null, createElement(TabHost))),
      );
    });
    await waitForExpect(() => expect(listUsers).toHaveBeenCalled());
    const input = document.body.querySelector('input[type="search"]') as HTMLInputElement;
    await act(async () => {
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      nativeInputValueSetter?.call(input, 'needle');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 350));
    });
    await waitForExpect(() => expect(listUsers.mock.calls.some((c) => c[0]?.search === 'needle')).toBe(true));
    const callsBefore = listUsers.mock.calls.length;
    await act(async () => {
      await listRefreshRef?.();
    });
    const lastCall = listUsers.mock.calls[listUsers.mock.calls.length - 1]?.[0];
    expect(lastCall?.search).toBe('needle');
    expect(listUsers.mock.calls.length).toBeGreaterThan(callsBefore);
  });

  it('F32: target switch while read recovery pending does not contaminate user B', async () => {
    const detailA: GovernanceUserDetailDto = {
      ...userDetailFixture('user-a', 'User A'),
      memberships: [mem('mem-a', 'SUSPENDED')],
    };
    const detailB: GovernanceUserDetailDto = userDetailFixture('user-b', 'User B');
    let failReadForA = false;
    getUser.mockImplementation(async (id: string) => {
      if (id === 'user-a' && failReadForA) {
        failReadForA = false;
        throw new Error('read failed for A');
      }
      if (id === 'user-a') return detailA;
      return detailB;
    });
    reactivateMembership.mockImplementation(async () => {
      failReadForA = true;
      return { ok: true };
    });

    function Harness() {
      const [userId, setUserId] = useState<string | null>('user-a');
      const identityMutations = useMasterIdentityPrivilegedMutations();
      identityMutationsRef = identityMutations;
      return createElement(
        'div',
        null,
        createElement('button', { type: 'button', 'data-testid': 'go-b', onClick: () => setUserId('user-b') }, 'B'),
        createElement(UserDetailDrawer, {
          userId,
          onClose: () => setUserId(null),
          identityMutations,
        }),
      );
    }

    const host = document.createElement('div');
    document.body.appendChild(host);
    activeRoot = createRoot(host);
    await act(async () => {
      activeRoot!.render(
        createElement(AppThemeProvider, null, createElement(LanguageProvider, null, createElement(Harness))),
      );
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('User A'));
    clickButtonContaining(
      translateKey('en', 'master.securityAccess.governance.membership.reactivate.action').text,
    );
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeTruthy(),
    );
    await act(async () => {
      document.querySelector('[data-testid="go-b"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('User B'));
    expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeFalsy();
  }, 20000);

  it('global lifecycle: ACTIVE to INACTIVE updates authoritative status chip in drawer', async () => {
    const permitted: GovernanceGlobalLifecycleAction[] = ['GLOBAL_DEACTIVATE', 'GLOBAL_SUSPEND'];
    let globalStatus: 'ACTIVE' | 'INACTIVE' = 'ACTIVE';
    const buildDetail = (): GovernanceUserDetailDto => ({
      ...userDetailFixture('user-a', 'User A'),
      globalAccountLifecycle: {
        globalAccountStatus: globalStatus,
        globalAccountEligible: globalStatus === 'ACTIVE',
        platformAccessUsable: globalStatus === 'ACTIVE',
        hasActiveMembershipRows: true,
        organizationAccessUsable: true,
        allowedActions: permitted,
        lifecycleActionsPermitted: globalStatus === 'ACTIVE' ? permitted : ['GLOBAL_REACTIVATE'],
      },
    });
    getUser.mockImplementation(async () => buildDetail());
    deactivateGlobalAccount.mockImplementation(async () => {
      globalStatus = 'INACTIVE';
      return { ok: true };
    });

    function Harness() {
      const identityMutations = useMasterIdentityPrivilegedMutations();
      return createElement(UserDetailDrawer, {
        userId: 'user-a',
        onClose: () => undefined,
        identityMutations,
      });
    }

    const host = document.createElement('div');
    document.body.appendChild(host);
    activeRoot = createRoot(host);
    await act(async () => {
      activeRoot!.render(
        createElement(AppThemeProvider, null, createElement(LanguageProvider, null, createElement(Harness))),
      );
    });
    await waitForExpect(() => expect(document.querySelector('[data-testid="global-account-lifecycle-panel"]')).toBeTruthy());
    act(() => {
      document.querySelector('[data-testid="global-lifecycle-deactivate"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
    });
    setControlledTextarea('privilege-reason', 'Governed deactivate reason 01');
    confirmOpenPrivilegeDialog(
      translateKey('en', 'master.securityAccess.governance.global.deactivate.confirm').text,
    );
    await waitForExpect(() => expect(deactivateGlobalAccount).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="global-account-lifecycle-panel"]')?.textContent).toMatch(
        /INACTIVE/i,
      ),
    );
  }, 20000);
});