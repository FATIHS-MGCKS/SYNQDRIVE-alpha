// @vitest-environment happy-dom
import { act, createElement, Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { LanguageProvider, translateKey } from '../../i18n/LanguageContext';
import { AppThemeProvider } from '../../context/AppThemeContext';
import { UserDetailDrawer } from './components/UserDetailDrawer';
import { MembershipGovernanceSection } from './components/MembershipGovernanceSection';
import { SecurityUsersTab } from './tabs/SecurityUsersTab';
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
import type {
  AuthoritativeAttentionReadResult,
  AuthoritativeUsersListReadResult,
} from './security-access-read-result';
import type {
  GovernanceGlobalLifecycleAction,
  GovernanceUserDetailDto,
  GovernanceUserMembershipDto,
  SecurityAttentionSummaryDto,
} from './types';

const EMPTY_ATTENTION_SUMMARY: SecurityAttentionSummaryDto = {
  total: 0,
  byCode: {
    MFA_MISSING: 0,
    MFA_REQUIRED: 0,
    ACCOUNT_LOCKED: 0,
    ACCOUNT_SUSPENDED: 0,
    PRIVILEGE_CHANGED: 0,
  },
  topItems: [],
  generatedAt: '2024-06-01T00:00:00Z',
  mfaMasterAdminPolicyEnabled: false,
};
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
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
import { SecurityAccessHub } from './SecurityAccessHub';
import { syncSecurityAccessUrl } from './security-access-url';
import { MfaStepUpDialog } from '../../components/mfa/MfaStepUpDialog';
import {
  handleMasterMfaDialogCancel,
  handleMasterMfaDialogSuccess,
} from '../master-app-mfa-lifecycle';

const getUser = vi.hoisted(() => vi.fn());
const listUsers = vi.hoisted(() => vi.fn());
const assignMembership = vi.hoisted(() => vi.fn());
const inviteMembership = vi.hoisted(() => vi.fn());
const suspendMembership = vi.hoisted(() => vi.fn());
const reactivateMembership = vi.hoisted(() => vi.fn());
const removeMembership = vi.hoisted(() => vi.fn());
const changeMembershipRole = vi.hoisted(() => vi.fn());
const deactivateGlobalAccount = vi.hoisted(() => vi.fn());
const suspendGlobalAccount = vi.hoisted(() => vi.fn());
const reactivateGlobalAccount = vi.hoisted(() => vi.fn());
const listUserSessions = vi.hoisted(() => vi.fn());
const revokeSession = vi.hoisted(() => vi.fn());
const revokeAllSessions = vi.hoisted(() => vi.fn());
const resetUserMfa = vi.hoisted(() => vi.fn());
const listOperational = vi.hoisted(() => vi.fn());
const listOrgRoles = vi.hoisted(() => vi.fn());
const getMembershipRoleAccess = vi.hoisted(() => vi.fn());
const attentionSummary = vi.hoisted(() => vi.fn());
const mfaChallenge = vi.hoisted(() => vi.fn());

vi.mock('../../lib/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../lib/api')>();
  return {
    ...mod,
    api: {
      ...mod.api,
      account: {
        ...mod.api.account,
        mfa: {
          ...mod.api.account.mfa,
          challenge: (...a: unknown[]) => mfaChallenge(...a),
        },
      },
      admin: {
        ...mod.api.admin,
        securityAccess: {
          ...mod.api.admin.securityAccess,
          getUser: (...a: unknown[]) => getUser(...a),
          listUsers: (...a: unknown[]) => listUsers(...a),
          listUserSessions: (...a: unknown[]) => listUserSessions(...a),
          assignMembership: (...a: unknown[]) => assignMembership(...a),
          inviteMembership: (...a: unknown[]) => inviteMembership(...a),
          suspendMembership: (...a: unknown[]) => suspendMembership(...a),
          reactivateMembership: (...a: unknown[]) => reactivateMembership(...a),
          removeMembership: (...a: unknown[]) => removeMembership(...a),
          changeMembershipRole: (...a: unknown[]) => changeMembershipRole(...a),
          deactivateGlobalAccount: (...a: unknown[]) => deactivateGlobalAccount(...a),
          suspendGlobalAccount: (...a: unknown[]) => suspendGlobalAccount(...a),
          reactivateGlobalAccount: (...a: unknown[]) => reactivateGlobalAccount(...a),
          revokeSession: (...a: unknown[]) => revokeSession(...a),
          revokeAllSessions: (...a: unknown[]) => revokeAllSessions(...a),
          resetUserMfa: (...a: unknown[]) => resetUserMfa(...a),
          listOrgRoles: (...a: unknown[]) => listOrgRoles(...a),
          getMembershipRoleAccess: (...a: unknown[]) => getMembershipRoleAccess(...a),
          attentionSummary: (...a: unknown[]) => attentionSummary(...a),
        },
      },
      organizations: {
        ...mod.api.organizations,
        listOperational: (...a: unknown[]) => listOperational(...a),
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
  vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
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

const stubIamMutations = {
  retryPendingAfterStepUp: async () => false,
  hasPending: () => false,
  clearPending: () => undefined,
};

async function continueIdentityMutationViaMasterMfaSuccessHandler(): Promise<void> {
  completeMfaForIdentityRetry();
  await act(async () => {
    const wrapRetry = async (runner: () => Promise<boolean>) => {
      try {
        return await runner();
      } catch {
        return false;
      }
    };
    await handleMasterMfaDialogSuccess(
      {
        retryOrgPatch: async () => false,
        iamMutations: stubIamMutations,
        identityMutations: identityMutationsRef!,
        orgHasPending: () => false,
      },
      wrapRetry,
    );
    await Promise.resolve();
  });
}

async function assertMfaStepUpDialogVisibleAndConfirmClicked(): Promise<void> {
  await waitForExpect(() => expect(document.querySelector('[data-testid="mfa-step-up-dialog"]')).toBeTruthy());
  const challengesBefore = mfaChallenge.mock.calls.length;
  await act(async () => {
    document.querySelector('[data-testid="mfa-step-up-confirm"]')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
    await Promise.resolve();
  });
  await waitForExpect(() => expect(mfaChallenge.mock.calls.length).toBeGreaterThan(challengesBefore));
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function renderSecurityAccessHubUsers(userId: string | null = null) {
  syncSecurityAccessUrl(
    { section: 'users', userId, organizationId: null, roleId: null, auditId: null, eventId: null },
    { replace: true },
  );
  function HubHarness() {
    const identityMutations = useMasterIdentityPrivilegedMutations();
    identityMutationsRef = identityMutations;
    return createElement(SecurityAccessHub, { identityMutations });
  }
  const host = document.createElement('div');
  document.body.appendChild(host);
  activeRoot = createRoot(host);
  await act(async () => {
    activeRoot!.render(
      createElement(AppThemeProvider, null, createElement(LanguageProvider, null, createElement(HubHarness))),
    );
  });
  await waitForExpect(() => expect(document.querySelector('[data-testid="security-access-hub"]')).toBeTruthy());
  if (userId) {
    await waitForExpect(() => expect(getUser).toHaveBeenCalled());
  }
}

async function renderSecurityAccessHubMasterAdmins(userId: string | null = null) {
  syncSecurityAccessUrl(
    { section: 'master-admins', userId, organizationId: null, roleId: null, auditId: null, eventId: null },
    { replace: true },
  );
  function HubHarness() {
    const identityMutations = useMasterIdentityPrivilegedMutations();
    identityMutationsRef = identityMutations;
    return createElement(SecurityAccessHub, { identityMutations });
  }
  const host = document.createElement('div');
  document.body.appendChild(host);
  activeRoot = createRoot(host);
  await act(async () => {
    activeRoot!.render(
      createElement(AppThemeProvider, null, createElement(LanguageProvider, null, createElement(HubHarness))),
    );
  });
  await waitForExpect(() => expect(document.querySelector('[data-testid="security-access-hub"]')).toBeTruthy());
  if (userId) {
    await waitForExpect(() => expect(getUser).toHaveBeenCalled());
  }
}

function mfaResetSuccessToastMessage(): string {
  return translateKey('en', 'master.securityAccess.userDetail.mfaReset.success').text;
}

function countMfaResetSuccessToasts(): number {
  const msg = mfaResetSuccessToastMessage();
  return vi.mocked(toast.success).mock.calls.filter((c) => c[0] === msg).length;
}

function countPrivilegedDrawerMutations(): number {
  return (
    resetUserMfa.mock.calls.length +
    revokeAllSessions.mock.calls.length +
    revokeSession.mock.calls.length +
    reactivateMembership.mock.calls.length +
    suspendMembership.mock.calls.length +
    removeMembership.mock.calls.length +
    changeMembershipRole.mock.calls.length +
    deactivateGlobalAccount.mock.calls.length +
    suspendGlobalAccount.mock.calls.length +
    reactivateGlobalAccount.mock.calls.length
  );
}

function clickDrawerAuthoritativeRefresh(): void {
  const refreshLabel = translateKey('en', 'master.securityAccess.userDetail.refresh').text;
  clickButtonContaining(refreshLabel, { disabled: false });
}

function hubUsersTableRowForEmail(email: string): HTMLTableRowElement | undefined {
  const listRoot = document.querySelector('[data-testid="security-users-tab"]');
  if (!listRoot) return undefined;
  const row = Array.from(listRoot.querySelectorAll('table tbody tr')).find((tr) => tr.textContent?.includes(email));
  if (row) return row as HTMLTableRowElement;
  const mobileRow = Array.from(listRoot.querySelectorAll('button')).find((b) => b.textContent?.includes(email));
  return mobileRow as HTMLTableRowElement | undefined;
}

async function clickSecurityAccessHubTab(section: 'overview' | 'master-admins' | 'users'): Promise<void> {
  await act(async () => {
    document.querySelector(`[data-testid="security-access-tab-${section}"]`)!.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
    await Promise.resolve();
  });
}

function overviewAttentionMetricValueElement(): Element | null {
  const label = translateKey('en', 'master.securityAccess.overview.metricAttentionTotal').text;
  const valueSpans = Array.from(document.querySelectorAll('span.font-mono.font-bold.tabular-nums'));
  for (const valueEl of valueSpans) {
    const card = valueEl.closest('div.flex.h-full.flex-col');
    if (card?.textContent?.includes(label)) return valueEl;
  }
  return null;
}

async function reapplyMasterAdminsHubFilters(searchNeedle: string, mfaValue: string): Promise<void> {
  await act(async () => {
    const searchInput = document.body.querySelector('input[type="search"]') as HTMLInputElement;
    const mfaSelect = document.body.querySelector('select') as HTMLSelectElement;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    setter?.call(searchInput, searchNeedle);
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    mfaSelect.value = mfaValue;
    mfaSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 350));
  });
}

async function assertOverviewAttentionMetricShowsTotal(
  total: number,
  opts?: { searchNeedle?: string; mfaValue?: string },
): Promise<void> {
  await clickSecurityAccessHubTab('overview');
  await waitForExpect(() => {
    const valueEl = overviewAttentionMetricValueElement();
    expect(valueEl).toBeTruthy();
    expect(valueEl!.textContent?.trim()).toBe(String(total));
  });
  await clickSecurityAccessHubTab('master-admins');
  if (opts?.searchNeedle && opts.mfaValue) {
    await reapplyMasterAdminsHubFilters(opts.searchNeedle, opts.mfaValue);
  }
}

function membershipStatusChip(status: string): string {
  return translateKey('en', 'master.securityAccess.governance.membership.statusChip', { status }).text;
}

function mem(
  memId: string,
  status: 'SUSPENDED' | 'ACTIVE' | 'INVITED' | 'REMOVED',
  orgId = 'org-1',
  orgName = 'Org One',
): GovernanceUserMembershipDto {
  return {
    membershipId: memId,
    organizationId: orgId,
    organizationName: orgName,
    organizationStatus: 'ACTIVE',
    organizationRoleId: 'role-1',
    role: 'WORKER',
    roleLabel: 'Worker',
    status,
  };
}

const detailStore = new Map<string, GovernanceUserDetailDto>();
const sessionsStore = new Map<string, ReturnType<typeof sessionFixtures>>();

function cloneDetail(d: GovernanceUserDetailDto): GovernanceUserDetailDto {
  return JSON.parse(JSON.stringify(d)) as GovernanceUserDetailDto;
}

function seedDetail(detail: GovernanceUserDetailDto): void {
  detailStore.set(detail.id, cloneDetail(detail));
}

function readDetail(id: string): GovernanceUserDetailDto | undefined {
  const row = detailStore.get(id);
  if (!row) return undefined;
  const presented = cloneDetail(row);
  presented.memberships = presented.memberships.filter((m) => m.status !== 'REMOVED');
  return presented;
}

function patchDetail(id: string, patch: (d: GovernanceUserDetailDto) => void): void {
  const row = detailStore.get(id);
  if (!row) return;
  patch(row);
  detailStore.set(id, row);
}

function lifecycleForStatus(status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'): GovernanceUserDetailDto['globalAccountLifecycle'] {
  const eligible = status === 'ACTIVE';
  const permitted: GovernanceGlobalLifecycleAction[] =
    status === 'ACTIVE'
      ? ['GLOBAL_DEACTIVATE', 'GLOBAL_SUSPEND']
      : ['GLOBAL_REACTIVATE'];
  return {
    globalAccountStatus: status,
    globalAccountEligible: eligible,
    platformAccessUsable: status === 'ACTIVE',
    hasActiveMembershipRows: true,
    organizationAccessUsable: status === 'ACTIVE',
    allowedActions: permitted,
    lifecycleActionsPermitted: permitted,
  };
}

function detailWithLifecycle(
  id: string,
  name: string,
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED',
  memberships: GovernanceUserMembershipDto[] = [],
): GovernanceUserDetailDto {
  const lifecycle = lifecycleForStatus(status);
  return {
    ...userDetailFixture(id, name),
    globalAccountStatus: status,
    platformAccessUsable: status === 'ACTIVE',
    memberships,
    globalAccountLifecycle: lifecycle,
  };
}

function roleAccessFixture(userId: string, membershipId: string) {
  return {
    targetUserId: userId,
    membershipId,
    organization: { id: 'org-1', name: 'Org One', status: 'ACTIVE' },
    globalIdentity: { id: userId, status: 'ACTIVE', platformRole: 'USER' },
    membership: { id: membershipId, status: 'ACTIVE', membershipRole: 'WORKER' },
    organizationRole: { id: 'role-1', name: 'Worker', membershipRole: 'WORKER' },
    effectiveRoleVersion: 1,
    permissions: {
      configuredAssigned: { trips: { read: true } },
      roleVersionDerived: { trips: { read: true } },
      configuredOverrideProjection: {},
      effective: { trips: { read: true } },
      runtimeGuardEffective: { trips: { read: true } },
      authoritativeEffective: { trips: { read: true } },
      usableAccess: true,
      membershipActive: true,
      privilegedCapabilities: [],
      deniedCapabilities: [],
      decisionReasons: [],
      overridesEnforcedByRuntimeAuthority: false,
      storedInactiveOverrides: [],
    },
  };
}

function wireStatefulDetailApi(): void {
  getUser.mockImplementation(async (id: string) => {
    const row = readDetail(id);
    if (!row) throw new Error(`API error 404: missing ${id}`);
    return row;
  });
  listUserSessions.mockImplementation(async (id: string) => {
    return sessionsStore.get(id) ?? [];
  });
  assignMembership.mockImplementation(async (userId: string, payload: { organizationId: string; membershipRole: string }) => {
    const memId = `mem-${payload.organizationId}`;
    patchDetail(userId, (d) => {
      const existing = d.memberships.find((m) => m.organizationId === payload.organizationId && m.status !== 'REMOVED');
      if (existing) {
        throw new Error('[MEMBERSHIP_ALREADY_EXISTS] assignment blocked for existing org membership');
      }
      d.memberships.push(mem(memId, 'ACTIVE', payload.organizationId, `Org ${payload.organizationId}`));
    });
    return { membershipId: memId };
  });
  inviteMembership.mockImplementation(async (userId: string, payload: { organizationId: string }) => {
    patchDetail(userId, (d) => {
      if (d.memberships.some((m) => m.organizationId === payload.organizationId && m.status !== 'REMOVED')) {
        throw new Error('[MEMBERSHIP_ALREADY_EXISTS] duplicate invitation target');
      }
      d.memberships.push(
        mem(`mem-inv-${payload.organizationId}`, 'INVITED', payload.organizationId, `Invited ${payload.organizationId}`),
      );
    });
    return { ok: true };
  });
  suspendMembership.mockImplementation(async (userId: string, membershipId: string) => {
    patchDetail(userId, (d) => {
      const m = d.memberships.find((x) => x.membershipId === membershipId);
      if (m) m.status = 'SUSPENDED';
    });
    return { ok: true };
  });
  reactivateMembership.mockImplementation(async (userId: string, membershipId: string) => {
    patchDetail(userId, (d) => {
      const m = d.memberships.find((x) => x.membershipId === membershipId);
      if (m) m.status = 'ACTIVE';
    });
    return { ok: true };
  });
  removeMembership.mockImplementation(async (userId: string, membershipId: string) => {
    patchDetail(userId, (d) => {
      d.memberships = d.memberships.filter((x) => x.membershipId !== membershipId);
    });
    return { ok: true };
  });
  changeMembershipRole.mockImplementation(async (userId: string, membershipId: string, payload: { organizationRoleId: string }) => {
    patchDetail(userId, (d) => {
      const m = d.memberships.find((x) => x.membershipId === membershipId);
      if (m) {
        m.organizationRoleId = payload.organizationRoleId;
        m.roleLabel = payload.organizationRoleId === 'role-admin' ? 'Admin' : 'Worker';
      }
    });
    return { ok: true };
  });
  deactivateGlobalAccount.mockImplementation(async (userId: string) => {
    patchDetail(userId, (d) => {
      d.globalAccountStatus = 'INACTIVE';
      d.globalAccountLifecycle = lifecycleForStatus('INACTIVE');
    });
    return { ok: true };
  });
  suspendGlobalAccount.mockImplementation(async (userId: string) => {
    patchDetail(userId, (d) => {
      d.globalAccountStatus = 'SUSPENDED';
      d.globalAccountLifecycle = lifecycleForStatus('SUSPENDED');
    });
    return { ok: true };
  });
  reactivateGlobalAccount.mockImplementation(async (userId: string) => {
    patchDetail(userId, (d) => {
      d.globalAccountStatus = 'ACTIVE';
      d.globalAccountLifecycle = lifecycleForStatus('ACTIVE');
    });
    return { ok: true };
  });
  revokeSession.mockImplementation(async (userId: string, sessionId: string) => {
    const rows = sessionsStore.get(userId) ?? [];
    sessionsStore.set(
      userId,
      rows.filter((s) => s.id !== sessionId),
    );
    patchDetail(userId, (d) => {
      d.activeSessionCount = Math.max(0, (sessionsStore.get(userId)?.length ?? 0));
    });
    return { ok: true };
  });
  revokeAllSessions.mockImplementation(async (userId: string) => {
    const rows = sessionsStore.get(userId) ?? [];
    sessionsStore.set(
      userId,
      rows.filter((s) => s.current),
    );
    return { ok: true };
  });
  resetUserMfa.mockImplementation(async (userId: string) => {
    patchDetail(userId, (d) => {
      d.mfa = { ...d.mfa, enrolled: false, recoveryCodesRemaining: 0 };
      d.mfaState = 'DISABLED';
    });
    return { ok: true };
  });
}

async function pickSelectOption(comboboxIndex: number, optionText: string) {
  const trigger = document.body.querySelectorAll('[role="combobox"]').item(comboboxIndex);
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

async function renderUserDetailDrawer(
  userId: string,
  opts?: {
    onUsersListRefresh?: () => Promise<AuthoritativeUsersListReadResult>;
    onAttentionRefresh?: () => Promise<AuthoritativeAttentionReadResult>;
  },
) {
  function Harness() {
    const identityMutations = useMasterIdentityPrivilegedMutations();
    identityMutationsRef = identityMutations;
    return createElement(UserDetailDrawer, {
      userId,
      onClose: () => undefined,
      identityMutations,
      onUsersListRefresh: opts?.onUsersListRefresh,
      onAttentionRefresh: opts?.onAttentionRefresh,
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
}

async function renderUserDetailDrawerWithMfa(
  userId: string,
  opts?: {
    onUsersListRefresh?: () => Promise<AuthoritativeUsersListReadResult>;
    onAttentionRefresh?: () => Promise<AuthoritativeAttentionReadResult>;
  },
) {
  function Harness() {
    const [stepUpOpen, setStepUpOpen] = useState(false);
    const skipMfaCancelCleanupRef = useRef(false);
    const identityMutations = useMasterIdentityPrivilegedMutations();
    identityMutationsRef = identityMutations;
    useEffect(() => {
      const onStepUp = () => setStepUpOpen(true);
      const onSettled = () => setStepUpOpen(false);
      window.addEventListener('synqdrive:step-up-required', onStepUp);
      window.addEventListener('synqdrive:step-up-settled', onSettled);
      return () => {
        window.removeEventListener('synqdrive:step-up-required', onStepUp);
        window.removeEventListener('synqdrive:step-up-settled', onSettled);
      };
    }, []);
    return createElement(
      Fragment,
      null,
      createElement(UserDetailDrawer, {
        userId,
        onClose: () => undefined,
        identityMutations,
        onUsersListRefresh: opts?.onUsersListRefresh,
        onAttentionRefresh: opts?.onAttentionRefresh,
      }),
      createElement(MfaStepUpDialog, {
        open: stepUpOpen,
        onClose: () => {
          setStepUpOpen(false);
          if (skipMfaCancelCleanupRef.current) {
            skipMfaCancelCleanupRef.current = false;
            window.dispatchEvent(new CustomEvent('synqdrive:step-up-settled'));
            return;
          }
          handleMasterMfaDialogCancel({
            clearOrgPatchPending: () => undefined,
            iamMutations: stubIamMutations,
            identityMutations,
          });
        },
        onSuccess: () => {
          skipMfaCancelCleanupRef.current = true;
          void (async () => {
            const wrapRetry = async (runner: () => Promise<boolean>) => {
              try {
                return await runner();
              } catch {
                return false;
              }
            };
            await handleMasterMfaDialogSuccess(
              {
                retryOrgPatch: async () => false,
                iamMutations: stubIamMutations,
                identityMutations,
                orgHasPending: () => false,
              },
              wrapRetry,
            );
            skipMfaCancelCleanupRef.current = false;
            setStepUpOpen(false);
            window.dispatchEvent(new CustomEvent('synqdrive:step-up-settled'));
          })();
        },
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
}

let identityMutationsRef: ReturnType<typeof useMasterIdentityPrivilegedMutations> | null = null;
let listRefreshRef: (() => Promise<AuthoritativeUsersListReadResult>) | null = null;
let activeRoot: Root | null = null;

describe('SEAL-B2 terminal stateful acceptance', () => {
  beforeEach(() => {
    setupAuth();
    mfaChallenge.mockImplementation(async () => ({
      stepUpToken: 'grant',
      accessToken: buildSyntheticAccessJwt('admin-1', 'fam-a', `mfa-${Date.now()}`),
    }));
    detailStore.clear();
    sessionsStore.clear();
    getUser.mockReset();
    listUsers.mockReset();
    assignMembership.mockReset();
    inviteMembership.mockReset();
    suspendMembership.mockReset();
    reactivateMembership.mockReset();
    removeMembership.mockReset();
    changeMembershipRole.mockReset();
    deactivateGlobalAccount.mockReset();
    suspendGlobalAccount.mockReset();
    reactivateGlobalAccount.mockReset();
    listUserSessions.mockReset();
    revokeSession.mockReset();
    revokeAllSessions.mockReset();
    resetUserMfa.mockReset();
    listOperational.mockReset();
    listOrgRoles.mockReset();
    getMembershipRoleAccess.mockReset();
    attentionSummary.mockReset();
    attentionSummary.mockResolvedValue(EMPTY_ATTENTION_SUMMARY);
    listUserSessions.mockResolvedValue([]);
    listUsers.mockResolvedValue({ data: [], meta: { totalPages: 1, total: 0 } });
    listOperational.mockResolvedValue({
      data: [{ id: 'org-1', companyName: 'Org One', orgStatus: 'ACTIVE' }],
      meta: { totalPages: 1 },
    });
    listOrgRoles.mockResolvedValue({
      data: [{ id: 'role-1', name: 'Worker', organizationId: 'org-1' }],
      meta: { totalPages: 1 },
    });
    getMembershipRoleAccess.mockResolvedValue(roleAccessFixture('user-a', 'mem-1'));
    wireStatefulDetailApi();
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

  it('F31: master-admins variant refresh preserves mfaState filter page 2 parallel refresh dedup and stale query ignored', async () => {
    const page1Row = {
      id: 'u-p1',
      name: 'Page One',
      email: 'p1@test',
      mfaState: 'DISABLED' as const,
      attentionCodes: [] as const,
      accountState: 'ACTIVE',
      platformRole: 'MASTER_ADMIN',
      role: 'Admin',
      lastActive: '2024-01-01',
      organizationId: '',
      organizationName: '',
      status: 'ACTIVE',
      activeSessionCount: 0,
    };
    const page2Row = {
      ...page1Row,
      id: 'u-p2',
      name: 'Page Two Enabled MFA',
      email: 'p2@test',
      mfaState: 'ENABLED' as const,
    };
    let stallPage1 = false;
    let releasePage1: ((v: { data: (typeof page1Row)[]; meta: { totalPages: number; total: number } }) => void) | null =
      null;
    listUsers.mockImplementation(async (query: { page?: number; mfaState?: string }) => {
      if (stallPage1 && query.page === 1 && query.mfaState === 'ENABLED') {
        stallPage1 = false;
        return new Promise((res) => {
          releasePage1 = res;
        });
      }
      if (query.page === 2 && query.mfaState === 'ENABLED') {
        return { data: [page2Row], meta: { totalPages: 2, total: 2 } };
      }
      if (query.mfaState === 'ENABLED') {
        return { data: [], meta: { totalPages: 2, total: 2 } };
      }
      return { data: [page1Row], meta: { totalPages: 2, total: 2 } };
    });

    function TabHost() {
      const register = useCallback((fn: (() => Promise<AuthoritativeUsersListReadResult>) | null) => {
        listRefreshRef = fn;
      }, []);
      return createElement(SecurityUsersTab, {
        variant: 'master-admins',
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

    const mfaSelect = document.body.querySelector('select') as HTMLSelectElement;
    await act(async () => {
      mfaSelect.value = 'ENABLED';
      mfaSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await waitForExpect(() => expect(listUsers.mock.calls.some((c) => c[0]?.mfaState === 'ENABLED')).toBe(true));

    const forwardLabel = translateKey('en', 'master.securityAccess.pagination.forward').text;
    await act(async () => {
      Array.from(document.body.querySelectorAll('button'))
        .find((b) => b.textContent?.includes(forwardLabel))!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Page Two Enabled MFA'));
    expect(listUsers.mock.calls[listUsers.mock.calls.length - 1]?.[0]).toMatchObject({ page: 2, mfaState: 'ENABLED' });

    const callsBeforeParallel = listUsers.mock.calls.length;
    await act(async () => {
      const a = listRefreshRef?.();
      const b = listRefreshRef?.();
      await Promise.all([a, b]);
    });
    expect(listUsers.mock.calls.length).toBe(callsBeforeParallel + 1);
    expect(listUsers.mock.calls[listUsers.mock.calls.length - 1]?.[0]).toMatchObject({ page: 2, mfaState: 'ENABLED' });

    stallPage1 = true;
    await act(async () => {
      const backLabel = translateKey('en', 'master.securityAccess.pagination.back').text;
      Array.from(document.body.querySelectorAll('button'))
        .find((b) => b.textContent?.includes(backLabel))!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await waitForExpect(() => expect(releasePage1).toBeTruthy());
    await act(async () => {
      Array.from(document.body.querySelectorAll('button'))
        .find((b) => b.textContent?.includes(forwardLabel))!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Page Two Enabled MFA'));
    await act(async () => {
      releasePage1?.({ data: [page1Row], meta: { totalPages: 2, total: 2 } });
      await Promise.resolve();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(document.body.textContent).toContain('Page Two Enabled MFA');
    expect(document.body.textContent).not.toContain('Page One');
  }, 20000);

  it('F35: different-query list refresh in-flight does not share promise or apply stale query results', async () => {
    const needleRow = {
      id: 'u-needle',
      name: 'Needle User',
      email: 'needle@test',
      mfaState: 'DISABLED' as const,
      attentionCodes: [] as const,
      accountState: 'ACTIVE',
      platformRole: null,
      role: 'Worker',
      lastActive: '2024-01-01',
      organizationId: '',
      organizationName: '',
      status: 'ACTIVE',
      activeSessionCount: 0,
    };
  const broadRow = { ...needleRow, id: 'u-broad', name: 'Broad User', email: 'broad@test' };
    let releaseStalled: ((value: { data: typeof needleRow[]; meta: { totalPages: number; total: number } }) => void) | null =
      null;
    listUsers.mockImplementation(async (query: { search?: string }) => {
      if (query.search === 'needle' && releaseStalled) {
        return new Promise((res) => {
          releaseStalled = res;
        });
      }
      if (query.search === 'needle') {
        return { data: [needleRow], meta: { totalPages: 1, total: 1 } };
      }
      return { data: [broadRow], meta: { totalPages: 1, total: 1 } };
    });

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
  await waitForExpect(() => expect(document.body.textContent).toContain('Broad User'));
    const input = document.body.querySelector('input[type="search"]') as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'needle');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 350));
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Needle User'));

    releaseStalled = null as unknown as typeof releaseStalled;
    let stallNeedleRefresh = true;
    listUsers.mockImplementation(async (query: { search?: string }) => {
      if (stallNeedleRefresh && query.search === 'needle') {
        stallNeedleRefresh = false;
        return new Promise((res) => {
          releaseStalled = res;
        });
      }
      if (query.search === 'needle') {
        return { data: [needleRow], meta: { totalPages: 1, total: 1 } };
      }
      return { data: [broadRow], meta: { totalPages: 1, total: 1 } };
    });
    const refreshA = listRefreshRef?.();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, '');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 350));
    });
    const callsBeforeB = listUsers.mock.calls.length;
    const refreshB = listRefreshRef?.();
    await waitForExpect(() => expect(listUsers.mock.calls.length).toBeGreaterThan(callsBeforeB));
    expect(listUsers.mock.calls[listUsers.mock.calls.length - 1]?.[0]?.search).toBeUndefined();
    await act(async () => {
      releaseStalled?.({ data: [needleRow], meta: { totalPages: 1, total: 1 } });
      await refreshA;
      await refreshB;
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Broad User'));
    expect(document.body.textContent).not.toContain('Needle User');
  }, 20000);

  it('F32: stale detail blocks second membership mutation after failed authoritative read', async () => {
    const suspendedDetail = detailWithLifecycle('user-a', 'User A', 'ACTIVE', [mem('mem-s', 'SUSPENDED')]);
    seedDetail(suspendedDetail);
    let failNextRead = false;
    getUser.mockImplementation(async (id: string) => {
      if (failNextRead) {
        failNextRead = false;
        throw new Error('authoritative read failed');
      }
      const row = readDetail(id);
      if (!row) throw new Error('missing');
      return row;
    });
    reactivateMembership.mockImplementation(async (userId: string, membershipId: string) => {
      failNextRead = true;
      patchDetail(userId, (d) => {
        const m = d.memberships.find((x) => x.membershipId === membershipId);
        if (m) m.status = 'ACTIVE';
      });
      return { ok: true };
    });

    await renderUserDetailDrawer('user-a');
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-s"]')).toBeTruthy());
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.reactivate.action').text);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() => expect(reactivateMembership).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="detail-authoritative-stale-banner"]')).toBeTruthy(),
    );

    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.reactivate.action').text);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.common.confirm').text);
    await act(async () => {
      await Promise.resolve();
    });
    expect(reactivateMembership).toHaveBeenCalledTimes(1);
  }, 20000);

  it('F32: deferred getUser while switching users leaves user B unchanged when user A resolves late', async () => {
    seedDetail(detailWithLifecycle('user-a', 'User A', 'ACTIVE', []));
    seedDetail(detailWithLifecycle('user-b', 'User B', 'ACTIVE', []));
    let resolveLateA: ((d: GovernanceUserDetailDto) => void) | null = null;
    getUser.mockImplementation(async (id: string) => {
      if (id === 'user-a' && resolveLateA !== null) {
        return new Promise((res) => {
          resolveLateA = res;
        });
      }
      const row = readDetail(id);
      if (!row) throw new Error('missing');
      return row;
    });
    resolveLateA = null;
    const lateFlag: { pending: boolean } = { pending: true };
    getUser.mockImplementation(async (id: string) => {
      if (id === 'user-a' && lateFlag.pending) {
        return new Promise((res) => {
          resolveLateA = res;
        });
      }
      const row = readDetail(id);
      if (!row) throw new Error('missing');
      return row;
    });

    function Harness() {
      const [userId, setUserId] = useState<string | null>('user-a');
      const identityMutations = useMasterIdentityPrivilegedMutations();
      return createElement(
        'div',
        null,
        createElement('button', { type: 'button', 'data-testid': 'go-b', onClick: () => setUserId('user-b') }, 'B'),
        createElement(UserDetailDrawer, { userId, onClose: () => setUserId(null), identityMutations }),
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
    await act(async () => {
      document.querySelector('[data-testid="go-b"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('User B'));
    await act(async () => {
      resolveLateA?.({
        ...detailWithLifecycle('user-a', 'User A WRONG', 'ACTIVE', []),
        name: 'User A WRONG',
      });
      lateFlag.pending = false;
      await Promise.resolve();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(document.body.textContent).toContain('User B');
    expect(document.body.textContent).not.toContain('User A WRONG');
  }, 20000);

  it('F32: double recovery click does not duplicate getUser beyond one retry read', async () => {
    const suspendedDetail = detailWithLifecycle('user-a', 'User A', 'ACTIVE', [mem('mem-s', 'SUSPENDED')]);
    seedDetail(suspendedDetail);
    let failNextRead = false;
    getUser.mockImplementation(async (id: string) => {
      if (failNextRead) {
        failNextRead = false;
        throw new Error('authoritative read failed');
      }
      return readDetail(id)!;
    });
    reactivateMembership.mockImplementation(async (userId: string, membershipId: string) => {
      failNextRead = true;
      patchDetail(userId, (d) => {
        const m = d.memberships.find((x) => x.membershipId === membershipId);
        if (m) m.status = 'ACTIVE';
      });
      return { ok: true };
    });

    await renderUserDetailDrawer('user-a');
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-s"]')).toBeTruthy());
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.reactivate.action').text);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeTruthy(),
    );
    let stallRetryRead = false;
    let releaseRetryRead: ((detail: GovernanceUserDetailDto) => void) | null = null;
    failNextRead = false;
    getUser.mockImplementation(async (id: string) => {
      if (stallRetryRead) {
        stallRetryRead = false;
        return new Promise<GovernanceUserDetailDto>((res) => {
          releaseRetryRead = res;
        });
      }
      const row = readDetail(id);
      if (!row) throw new Error('missing');
      return row;
    });
    const callsBeforeRetry = getUser.mock.calls.length;
    const retryBtn = document.querySelector('[data-testid="read-refresh-retry-only"]')!;
    stallRetryRead = true;
    await act(async () => {
      retryBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      retryBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => expect(releaseRetryRead).toBeTruthy());
    expect(getUser.mock.calls.length - callsBeforeRetry).toBe(1);
    await act(async () => {
      releaseRetryRead?.(readDetail('user-a')!);
      await Promise.resolve();
    });
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeFalsy(),
    );
    expect(reactivateMembership).toHaveBeenCalledTimes(1);
  }, 20000);

  it('global lifecycle: INACTIVE to ACTIVE then ACTIVE to SUSPENDED then SUSPENDED to ACTIVE', async () => {
    seedDetail(detailWithLifecycle('user-a', 'User A', 'INACTIVE', [mem('mem-1', 'ACTIVE')]));
    await renderUserDetailDrawer('user-a');
    await waitForExpect(() => expect(document.querySelector('[data-testid="global-account-lifecycle-panel"]')).toBeTruthy());

    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.global.reactivate.action').text);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.governance.global.reactivate.confirm').text);
    await waitForExpect(() => expect(reactivateGlobalAccount).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="global-account-lifecycle-panel"]')?.textContent).toMatch(/ACTIVE/i),
    );
    await waitForExpect(() => expect(document.querySelector('[data-testid="global-lifecycle-suspend"]')).toBeTruthy());

    act(() => {
      document.querySelector('[data-testid="global-lifecycle-suspend"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
    });
    setControlledTextarea('privilege-reason', 'Governed suspend reason 01');
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.governance.global.suspend.confirm').text);
    await waitForExpect(() => expect(suspendGlobalAccount).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="global-account-lifecycle-panel"]')?.textContent).toMatch(
        /SUSPENDED/i,
      ),
    );

    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.global.reactivate.action').text);
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.governance.global.reactivate.confirm').text);
    await waitForExpect(() => expect(reactivateGlobalAccount).toHaveBeenCalledTimes(2));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="global-account-lifecycle-panel"]')?.textContent).toMatch(/ACTIVE/i),
    );
  }, 20000);

  it('membership ASSIGN INVITE SUSPEND REMOVE ROLE_CHANGE with two org rows updates authoritative UI', async () => {
    const o2BetaLabelBefore = 'Org Beta baseline';
    listOperational.mockResolvedValue({
      data: [
        { id: 'org-3', companyName: 'Org Gamma', orgStatus: 'ACTIVE' },
        { id: 'org-4', companyName: 'Org Delta', orgStatus: 'ACTIVE' },
      ],
      meta: { totalPages: 1 },
    });
    seedDetail(
      detailWithLifecycle('user-a', 'User A', 'ACTIVE', [
        mem('mem-o1', 'ACTIVE', 'org-1', 'Org Alpha'),
        mem('mem-o2', 'ACTIVE', 'org-2', o2BetaLabelBefore),
      ]),
    );
    getMembershipRoleAccess.mockImplementation(async (targetUserId: string, membershipId: string) => {
      const base = roleAccessFixture(targetUserId, membershipId);
      if (membershipId === 'mem-o2') {
        return { ...base, effectiveRoleVersion: 1, permissions: { ...base.permissions, authoritativeEffective: { trips: { read: true } } } };
      }
      return base;
    });
    await renderUserDetailDrawer('user-a');
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-o1"]')).toBeTruthy());
    expect(document.querySelector('[data-testid="membership-row-mem-o2"]')?.textContent).toContain(o2BetaLabelBefore);

    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    const suspendLabel = translateKey('en', 'master.securityAccess.governance.membership.suspend.action').text;
    const rowO2 = document.querySelector('[data-testid="membership-row-mem-o2"]')!;
    act(() =>
      Array.from(rowO2.querySelectorAll('button'))
        .find((b) => (b.textContent ?? '').includes(suspendLabel))!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    setControlledTextarea('privilege-reason', 'Governed suspend reason 02');
    confirmOpenPrivilegeDialog(confirmLabel);
    await waitForExpect(() =>
      expect(suspendMembership).toHaveBeenCalledWith(
        'user-a',
        'mem-o2',
        expect.objectContaining({ reason: 'Governed suspend reason 02', idempotencyKey: expect.any(String) }),
      ),
    );
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="membership-row-mem-o2"]')?.textContent).toContain(
        membershipStatusChip('SUSPENDED'),
      ),
    );
    expect(document.querySelector('[data-testid="membership-row-mem-o2"]')?.textContent).not.toContain(
      membershipStatusChip('ACTIVE'),
    );

    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.assign.action').text);
    await pickSelectOption(0, 'Org Gamma');
    await act(async () => {
      document.querySelector('[data-testid="membership-assign-confirm"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() =>
      expect(assignMembership).toHaveBeenCalledWith(
        'user-a',
        expect.objectContaining({ organizationId: 'org-3', membershipRole: expect.any(String) }),
      ),
    );
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-org-3"]')).toBeTruthy());
    expect(document.querySelector('[data-testid="membership-row-mem-org-3"]')?.textContent).toContain(
      membershipStatusChip('ACTIVE'),
    );

    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.invite.action').text);
    await pickSelectOption(0, 'Org Delta');
    await act(async () => {
      document.querySelector('[data-testid="membership-invite-confirm"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() =>
      expect(inviteMembership).toHaveBeenCalledWith(
        'user-a',
        expect.objectContaining({ organizationId: 'org-4' }),
      ),
    );
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-inv-org-4"]')).toBeTruthy());
    expect(document.querySelector('[data-testid="membership-row-mem-inv-org-4"]')?.textContent).toContain(
      membershipStatusChip('INVITED'),
    );

    listOrgRoles.mockImplementation(async ({ page, organizationId }: { page?: number; organizationId?: string }) => {
      if (page === 1) {
        return { data: [{ id: 'role-worker', name: 'Worker', organizationId }], meta: { totalPages: 2 } };
      }
      return { data: [{ id: 'role-admin', name: 'Admin', organizationId }], meta: { totalPages: 2 } };
    });
    const rowO2WithEa = document.querySelector('[data-testid="membership-row-mem-o2"]')!;
    act(() =>
      Array.from(rowO2WithEa.querySelectorAll('button'))
        .find((b) =>
          (b.textContent ?? '').includes(
            translateKey('en', 'master.securityAccess.governance.roleChange.action').text,
          ),
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    await pickSelectOption(0, 'Admin');
    await act(async () => {
      document.querySelector('[data-testid="membership-role-change-confirm"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() =>
      expect(changeMembershipRole).toHaveBeenCalledWith(
        'user-a',
        'mem-o2',
        expect.objectContaining({ organizationRoleId: 'role-admin', idempotencyKey: expect.any(String) }),
      ),
    );
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="membership-row-mem-o2"]')?.textContent).toContain('Admin'),
    );

    act(() =>
      Array.from(document.querySelector('[data-testid="membership-row-mem-o1"]')!.querySelectorAll('button'))
        .find((b) =>
          (b.textContent ?? '').includes(
            translateKey('en', 'master.securityAccess.governance.membership.remove.action').text,
          ),
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    setControlledTextarea('privilege-reason', 'Governed removal reason 02');
    confirmOpenPrivilegeDialog(confirmLabel);
    await waitForExpect(() =>
      expect(removeMembership).toHaveBeenCalledWith(
        'user-a',
        'mem-o1',
        expect.objectContaining({ reason: 'Governed removal reason 02' }),
      ),
    );
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-o1"]')).toBeFalsy());
    expect(document.querySelector('[data-testid="membership-row-mem-o2"]')?.textContent).toContain(o2BetaLabelBefore);
    expect(assignMembership).toHaveBeenCalledTimes(1);
    expect(inviteMembership).toHaveBeenCalledTimes(1);
  }, 30000);

  it('membership Effective Access panel refreshes authoritative projection after role change while open', async () => {
    listOrgRoles.mockImplementation(async ({ page, organizationId }: { page?: number; organizationId?: string }) => {
      if (page === 1) {
        return { data: [{ id: 'role-worker', name: 'Worker', organizationId }], meta: { totalPages: 2 } };
      }
      return { data: [{ id: 'role-admin', name: 'Admin', organizationId }], meta: { totalPages: 2 } };
    });
    getMembershipRoleAccess.mockResolvedValue({
      targetUserId: 'user-a',
      membershipId: 'mem-ea',
      organization: { id: 'org-ea', name: 'Org EA', status: 'ACTIVE' },
      globalIdentity: { id: 'user-a', status: 'ACTIVE', platformRole: 'USER' },
      membership: { id: 'mem-ea', status: 'ACTIVE', membershipRole: 'WORKER' },
      organizationRole: { id: 'role-1', name: 'Worker', membershipRole: 'WORKER' },
      effectiveRoleVersion: { version: 'v1' },
      permissions: roleAccessFixture('user-a', 'mem-ea').permissions,
    });
    seedDetail(detailWithLifecycle('user-a', 'User A', 'ACTIVE', [mem('mem-ea', 'ACTIVE', 'org-ea', 'Org EA')]));

    function MembershipHarness() {
      const [detail, setDetail] = useState(() => readDetail('user-a')!);
      const identityMutations = useMasterIdentityPrivilegedMutations();
      return createElement(MembershipGovernanceSection, {
        userId: 'user-a',
        detail,
        drawerGeneration: 1,
        identityMutations,
        isMutationTargetCurrent: () => true,
        onChanged: async () => {
          const refreshed = readDetail('user-a');
          if (refreshed) setDetail(refreshed);
        },
      });
    }

    const host = document.createElement('div');
    document.body.appendChild(host);
    activeRoot = createRoot(host);
    await act(async () => {
      activeRoot!.render(
        createElement(AppThemeProvider, null, createElement(LanguageProvider, null, createElement(MembershipHarness))),
      );
    });
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-ea"]')).toBeTruthy());
    const row = document.querySelector('[data-testid="membership-row-mem-ea"]')!;
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.roleAccess.open').text);
    await waitForExpect(() => expect(getMembershipRoleAccess).toHaveBeenCalledWith('user-a', 'mem-ea'));
    await waitForExpect(() => expect(document.querySelector('[data-testid="effective-access-panel"]')).toBeTruthy());
    const callsBeforeRoleChange = getMembershipRoleAccess.mock.calls.length;
    getMembershipRoleAccess.mockImplementation(async (targetUserId: string, membershipId: string) => {
      const base = roleAccessFixture(targetUserId, membershipId);
      return {
        ...base,
        organization: { id: 'org-ea', name: 'Org EA', status: 'ACTIVE' },
        organizationRole: { id: 'role-admin', name: 'Admin', membershipRole: 'WORKER' },
        effectiveRoleVersion: { version: 'v2' },
        permissions: {
          ...base.permissions,
          authoritativeEffective: { settings: { manage: true } },
          runtimeGuardEffective: { settings: { manage: true } },
        },
      };
    });
    act(() =>
      Array.from(row.querySelectorAll('button'))
        .find((b) =>
          (b.textContent ?? '').includes(
            translateKey('en', 'master.securityAccess.governance.roleChange.action').text,
          ),
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    await pickSelectOption(0, 'Admin');
    await act(async () => {
      document.querySelector('[data-testid="membership-role-change-confirm"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() =>
      expect(changeMembershipRole).toHaveBeenCalledWith(
        'user-a',
        'mem-ea',
        expect.objectContaining({ organizationRoleId: 'role-admin' }),
      ),
    );
    await waitForExpect(() => expect(getMembershipRoleAccess.mock.calls.length).toBeGreaterThan(callsBeforeRoleChange));
    expect(getMembershipRoleAccess.mock.calls[getMembershipRoleAccess.mock.calls.length - 1]).toEqual([
      'user-a',
      'mem-ea',
    ]);
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="effective-access-panel"]')).toBeTruthy(),
    );
    await waitForExpect(() => {
      const label = document.querySelector('[data-testid="effective-role-version-label"]');
      expect(label?.textContent ?? '').toContain('v2');
    });
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="effective-access-runtime-section"]')?.textContent ?? '').toMatch(
        /settings/i,
      ),
    );

    act(() =>
      Array.from(row.querySelectorAll('button'))
        .find((b) =>
          (b.textContent ?? '').includes(
            translateKey('en', 'master.securityAccess.governance.membership.remove.action').text,
          ),
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    setControlledTextarea('privilege-reason', 'Governed removal reason ea');
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-ea"]')).toBeFalsy());
    expect(document.querySelector('[data-testid="effective-access-panel"]')).toBeFalsy();
  }, 20000);

  it('governance errors: LAST_EFFECTIVE_ADMIN remove inactive org assign filter GLOBAL_ACCOUNT_TRANSITION_BLOCKED deactivate', async () => {
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.success).mockClear();
    seedDetail(detailWithLifecycle('user-a', 'User A', 'ACTIVE', [mem('mem-only', 'ACTIVE')]));
    await renderUserDetailDrawer('user-a');
    await waitForExpect(() => expect(document.querySelector('[data-testid="membership-row-mem-only"]')).toBeTruthy());

    removeMembership.mockRejectedValueOnce(new Error('[LAST_EFFECTIVE_ADMIN] cannot remove'));
    act(() =>
      Array.from(document.querySelector('[data-testid="membership-row-mem-only"]')!.querySelectorAll('button'))
        .find((b) =>
          (b.textContent ?? '').includes(
            translateKey('en', 'master.securityAccess.governance.membership.remove.action').text,
          ),
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    setControlledTextarea('privilege-reason', 'Governed removal reason 03');
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() => expect(removeMembership).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(vi.mocked(toast.error).mock.calls.some((c) => String(c[0]).includes('LAST_EFFECTIVE_ADMIN'))).toBe(
        true,
      ),
    );
    expect(document.querySelector('[data-testid="membership-row-mem-only"]')?.textContent).toContain(
      membershipStatusChip('ACTIVE'),
    );
    expect(vi.mocked(toast.success)).not.toHaveBeenCalled();
    clickButtonContaining(translateKey('en', 'master.securityAccess.common.cancel').text);

    listOperational.mockImplementation(async ({ page }: { page?: number }) => {
      if (page === 1) {
        return { data: [{ id: 'org-active', companyName: 'Active Org', orgStatus: 'ACTIVE' }], meta: { totalPages: 2 } };
      }
      return { data: [{ id: 'org-inactive', companyName: 'Inactive Org', orgStatus: 'INACTIVE' }], meta: { totalPages: 2 } };
    });
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.assign.action').text);
    await waitForExpect(() => expect(listOperational.mock.calls.some((c) => c[0]?.page === 2)).toBe(true));
    await waitForExpect(() => expect(document.body.textContent ?? '').not.toContain('Loading'));
    const orgTrigger = document.body.querySelectorAll('[role="combobox"]').item(0);
    await act(async () => {
      orgTrigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    const optionLabels = Array.from(document.body.querySelectorAll('[role="option"]')).map((o) => o.textContent ?? '');
    expect(optionLabels.some((l) => l.includes('Active Org'))).toBe(true);
    expect(optionLabels.some((l) => l.includes('Inactive Org'))).toBe(false);
    clickButtonContaining(translateKey('en', 'master.securityAccess.common.cancel').text);
    const toastErrorsBeforeDeactivate = vi.mocked(toast.error).mock.calls.length;
    deactivateGlobalAccount.mockRejectedValueOnce(new Error('[GLOBAL_ACCOUNT_TRANSITION_BLOCKED] blocked'));
    act(() => {
      document.querySelector('[data-testid="global-lifecycle-deactivate"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
    });
    setControlledTextarea('privilege-reason', 'Governed deactivate reason 02');
    confirmOpenPrivilegeDialog(
      translateKey('en', 'master.securityAccess.governance.global.deactivate.confirm').text,
    );
    await waitForExpect(() => expect(deactivateGlobalAccount).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(vi.mocked(toast.error).mock.calls.length).toBeGreaterThan(toastErrorsBeforeDeactivate),
    );
    expect(document.querySelector('[data-testid="global-account-lifecycle-panel"]')?.textContent).toMatch(/ACTIVE/i);
    expect(document.querySelector('[data-testid="global-account-lifecycle-panel"]')?.textContent).not.toMatch(
      /INACTIVE/i,
    );
  }, 20000);

  it('governance assign surfaces ORGANIZATION_NOT_ACTIVE rejection with rendered error', async () => {
    vi.mocked(toast.error).mockClear();
    seedDetail(detailWithLifecycle('user-a', 'User A', 'ACTIVE', []));
    listOperational.mockReset();
    listOperational.mockResolvedValue({
      data: [{ id: 'org-went-inactive', companyName: 'Went Inactive', orgStatus: 'ACTIVE' }],
      meta: { totalPages: 1 },
    });
    assignMembership.mockRejectedValueOnce(new Error('[ORGANIZATION_NOT_ACTIVE] org no longer active'));
    await renderUserDetailDrawer('user-a');
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.assign.action').text);
    await waitForExpect(() => expect(listOperational).toHaveBeenCalled());
    await pickSelectOption(0, 'Went Inactive');
    await act(async () => {
      document.querySelector('[data-testid="membership-assign-confirm"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() => expect(assignMembership).toHaveBeenCalledTimes(1));
    await waitForExpect(() =>
      expect(vi.mocked(toast.error).mock.calls.some((c) => String(c[0]).includes('ORGANIZATION_NOT_ACTIVE'))).toBe(
        true,
      ),
    );
    expect(vi.mocked(toast.success)).not.toHaveBeenCalled();
  }, 20000);

  it('org pagination page 2 assign selection and role pagination page 2 in role-change dialog', async () => {
    seedDetail(detailWithLifecycle('user-a', 'User A', 'ACTIVE', [mem('mem-r', 'ACTIVE', 'org-x', 'Org X')]));
    listOperational.mockImplementation(async ({ page }: { page?: number }) => {
      if (page === 1) {
        return { data: [{ id: 'org-page-1', companyName: 'First Page Org', orgStatus: 'ACTIVE' }], meta: { totalPages: 2 } };
      }
      return { data: [{ id: 'org-page-2', companyName: 'Second Page Org', orgStatus: 'ACTIVE' }], meta: { totalPages: 2 } };
    });
    await renderUserDetailDrawer('user-a');
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.assign.action').text);
    await waitForExpect(() => expect(listOperational.mock.calls.some((c) => c[0]?.page === 2)).toBe(true));
    await pickSelectOption(0, 'Second Page Org');
    await waitForExpect(() => expect(listOrgRoles).toHaveBeenCalled());
    clickButtonContaining(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() =>
      expect(assignMembership).toHaveBeenCalledWith(
        'user-a',
        expect.objectContaining({ organizationId: 'org-page-2' }),
      ),
    );

    listOrgRoles.mockImplementation(async ({ page, organizationId }: { page?: number; organizationId?: string }) => {
      if (page === 1) {
        return { data: [{ id: 'role-p1', name: 'Role Page One', organizationId }], meta: { totalPages: 2 } };
      }
      return { data: [{ id: 'role-p2', name: 'Role Page Two', organizationId }], meta: { totalPages: 2 } };
    });
    const row = document.querySelector('[data-testid="membership-row-mem-r"]')!;
    act(() =>
      Array.from(row.querySelectorAll('button'))
        .find((b) =>
          (b.textContent ?? '').includes(
            translateKey('en', 'master.securityAccess.governance.roleChange.action').text,
          ),
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    await waitForExpect(() => expect(listOrgRoles.mock.calls.some((c) => c[0]?.page === 2)).toBe(true));
    await pickSelectOption(0, 'Role Page Two');
    clickButtonContaining(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() =>
      expect(changeMembershipRole).toHaveBeenCalledWith(
        'user-a',
        'mem-r',
        expect.objectContaining({ organizationRoleId: 'role-p2' }),
      ),
    );
  }, 20000);

  it('role discovery retry uses assign-invite-roles-retry after initial listOrgRoles failure', async () => {
    seedDetail(detailWithLifecycle('user-a', 'User A', 'ACTIVE', []));
    listOrgRoles.mockRejectedValueOnce(new Error('roles down'));
    await renderUserDetailDrawer('user-a');
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.assign.action').text);
    await pickSelectOption(0, 'Org One');
    await waitForExpect(() => expect(document.querySelector('[data-testid="assign-invite-roles-error"]')).toBeTruthy());
    const callsAfterFail = listOrgRoles.mock.calls.length;
    await act(async () => {
      document.querySelector('[data-testid="assign-invite-roles-retry"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() => expect(listOrgRoles.mock.calls.length).toBeGreaterThan(callsAfterFail));
    await waitForExpect(() => expect(document.querySelector('[data-testid="assign-invite-roles-error"]')).toBeFalsy());
    clickButtonContaining(translateKey('en', 'master.securityAccess.common.confirm').text);
    await waitForExpect(() => expect(assignMembership).toHaveBeenCalledTimes(1));
  }, 20000);

  it('session single revoke removes other session row and refreshes authoritative session read', async () => {
    const base = detailWithLifecycle('user-a', 'User A', 'ACTIVE', []);
    seedDetail(base);
    sessionsStore.set('user-a', sessionFixtures('user-a'));
    await renderUserDetailDrawer('user-a');
    await waitForExpect(() => expect(document.body.textContent).toContain('Other user-a'));
    const sessionLoadsAfterMount = listUserSessions.mock.calls.length;
    clickButtonContaining(translateKey('en', 'master.securityAccess.own.endSession').text, { disabled: false, exact: true });
    await waitForExpect(() =>
      expect(revokeSession).toHaveBeenCalledWith('user-a', 'user-a-other', expect.any(Object)),
    );
    await waitForExpect(() =>
      expect(listUserSessions.mock.calls.length).toBeGreaterThan(sessionLoadsAfterMount),
    );
    await waitForExpect(() => expect(document.body.textContent).not.toContain('Other user-a'));
    await waitForExpect(() => expect(document.body.textContent).toContain('Current device'));
  }, 20000);

  it('SEAL-C0-C: hub search and MFA filter preserved; row + hub attention match mocks after session/MFA actions', async () => {
    const attentionLabel = translateKey('en', 'master.securityAccess.attention.MFA_REQUIRED').text;
    const enabledMfaLabel = translateKey('en', 'master.securityAccess.mfaState.ENABLED').text;
    const disabledMfaLabel = translateKey('en', 'master.securityAccess.mfaState.DISABLED').text;
    const hubSearchNeedle = 'a@test';
    const listRow = {
      id: 'user-a',
      name: 'User A',
      email: hubSearchNeedle,
      role: 'Admin',
      platformRole: 'MASTER_ADMIN' as const,
      accountState: 'ACTIVE' as const,
      mfaState: 'ENABLED' as const,
      attentionCodes: ['MFA_REQUIRED' as const],
      lastActive: '2024-01-01',
    };
    let listMfaState = 'ENABLED';
    let listAttentionCodes: (typeof listRow.attentionCodes)[number][] = ['MFA_REQUIRED'];
    let attentionTotal = 2;
    listUsers.mockImplementation(
      async (query: { search?: string; mfaState?: string; platformRole?: string }) => {
        const search = query.search?.toLowerCase() ?? '';
        const matchesSearch =
          !search ||
          listRow.name.toLowerCase().includes(search) ||
          listRow.email.toLowerCase().includes(search);
        const matchesMfa = !query.mfaState || query.mfaState === listMfaState;
        const matchesRole = !query.platformRole || query.platformRole === listRow.platformRole;
        if (!matchesSearch || !matchesMfa || !matchesRole) {
          return { data: [], meta: { totalPages: 1, total: 0, page: 1, limit: 25 } };
        }
        return {
          data: [
            {
              ...listRow,
              mfaState: listMfaState as typeof listRow.mfaState,
              attentionCodes: listAttentionCodes,
            },
          ],
          meta: { totalPages: 1, total: 1, page: 1, limit: 25 },
        };
      },
    );
    attentionSummary.mockImplementation(async () => ({
      ...EMPTY_ATTENTION_SUMMARY,
      total: attentionTotal,
      topItems:
        attentionTotal > 0
          ? [
              {
                code: 'MFA_REQUIRED' as const,
                userId: 'user-a',
                displayName: 'User A',
                email: hubSearchNeedle,
                message: 'Fixture attention',
              },
            ]
          : [],
    }));
    const base = detailWithLifecycle('user-a', 'User A', 'ACTIVE', []);
    seedDetail({
      ...base,
      mfa: { ...base.mfa, enrolled: true, recoveryCodesRemaining: 5 },
      mfaState: 'ENABLED',
      attentionCodes: ['MFA_REQUIRED'],
    });
    sessionsStore.set('user-a', sessionFixtures('user-a'));
    await renderSecurityAccessHubMasterAdmins(null);
    await waitForExpect(() => expect(listUsers).toHaveBeenCalled());
    const searchInput = document.body.querySelector('input[type="search"]') as HTMLInputElement;
    const mfaSelect = document.body.querySelector('select') as HTMLSelectElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, hubSearchNeedle);
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      mfaSelect.value = 'ENABLED';
      mfaSelect.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 350));
    });
    await waitForExpect(() =>
      expect(listUsers.mock.calls.some((c) => c[0]?.search === hubSearchNeedle && c[0]?.mfaState === 'ENABLED')).toBe(
        true,
      ),
    );

    await assertOverviewAttentionMetricShowsTotal(2, {
      searchNeedle: hubSearchNeedle,
      mfaValue: 'ENABLED',
    });

    await act(async () => {
      hubUsersTableRowForEmail(hubSearchNeedle)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    await waitForExpect(() => expect(getUser).toHaveBeenCalled());
    await waitForExpect(() => expect(document.body.textContent).toContain('User A'));

    const listCallsBefore = () => listUsers.mock.calls.length;
    const attentionCallsBefore = () => attentionSummary.mock.calls.length;
    const listBaseline = listCallsBefore();
    const attentionBaseline = attentionCallsBefore();

    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.revokeOtherSessions').text, {
      disabled: false,
    });
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.revokeAll.confirm').text);
    await waitForExpect(() => expect(revokeAllSessions).toHaveBeenCalledWith('user-a', expect.any(Object)));
    await waitForExpect(() => expect(listCallsBefore()).toBeGreaterThan(listBaseline));
    await waitForExpect(() => expect(attentionCallsBefore()).toBeGreaterThan(attentionBaseline));

    await waitForExpect(() => {
      const row = hubUsersTableRowForEmail(hubSearchNeedle);
      expect(row).toBeTruthy();
      expect(row!.textContent).toContain(enabledMfaLabel);
      expect(row!.textContent).toContain(attentionLabel);
    });
    const listCallsAfterRevokeRefresh = listCallsBefore();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });

    const detailBeforeMfa = getUser.mock.calls.length;
    const listAfterRevoke = listCallsAfterRevokeRefresh;
    const attentionAfterRevoke = attentionCallsBefore();
    resetUserMfa.mockImplementation(async (userId: string) => {
      listMfaState = 'DISABLED';
      listAttentionCodes = [];
      attentionTotal = 1;
      patchDetail(userId, (d) => {
        d.mfa = { ...d.mfa, enrolled: false, recoveryCodesRemaining: 0 };
        d.mfaState = 'DISABLED';
      });
      return { ok: true };
    });
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.resetMfa').text);
    setControlledTextarea('privilege-reason', 'Security incident 01');
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.mfaReset.confirm').text);
    await waitForExpect(() =>
      expect(resetUserMfa).toHaveBeenCalledWith('user-a', expect.objectContaining({ reason: 'Security incident 01' })),
    );
    await waitForExpect(() => expect(getUser.mock.calls.length).toBeGreaterThan(detailBeforeMfa));
    await waitForExpect(() => expect(listCallsBefore()).toBeGreaterThan(listAfterRevoke));
    await waitForExpect(() => expect(attentionCallsBefore()).toBeGreaterThan(attentionAfterRevoke));

    await waitForExpect(() => expect(document.body.textContent).toContain(disabledMfaLabel));
    await waitForExpect(() => {
      expect(hubUsersTableRowForEmail(hubSearchNeedle)).toBeFalsy();
      expect(listUsers.mock.calls[listUsers.mock.calls.length - 1]?.[0]).toMatchObject({
        search: hubSearchNeedle,
        mfaState: 'ENABLED',
      });
    });
    const searchInputAfter = document.body.querySelector('input[type="search"]') as HTMLInputElement;
    const mfaSelectAfter = document.body.querySelector('select') as HTMLSelectElement;
    expect(searchInputAfter.value).toBe(hubSearchNeedle);
    expect(mfaSelectAfter.value).toBe('ENABLED');
    const lastFilteredMasterAdminListCall = [...listUsers.mock.calls]
      .reverse()
      .find(
        (call) =>
          call[0]?.platformRole === 'MASTER_ADMIN' &&
          call[0]?.search === hubSearchNeedle &&
          call[0]?.mfaState === 'ENABLED',
      );
    expect(lastFilteredMasterAdminListCall?.[0]).toMatchObject({
      search: hubSearchNeedle,
      mfaState: 'ENABLED',
      platformRole: 'MASTER_ADMIN',
    });
    await assertOverviewAttentionMetricShowsTotal(1, {
      searchNeedle: hubSearchNeedle,
      mfaValue: 'ENABLED',
    });
  }, 30000);

  it('session revoke revoke-all and MFA reset refresh sessions and user detail authoritatively', async () => {
    const base = detailWithLifecycle('user-a', 'User A', 'ACTIVE', []);
    seedDetail({
      ...base,
      mfa: { ...base.mfa, enrolled: true, recoveryCodesRemaining: 5 },
      mfaState: 'ENABLED',
    });
    sessionsStore.set('user-a', sessionFixtures('user-a'));
    await renderUserDetailDrawer('user-a');
    await waitForExpect(() => expect(document.body.textContent).toContain('Other user-a'));
    const detailLoadsAfterMount = getUser.mock.calls.length;
    const sessionLoadsAfterMount = listUserSessions.mock.calls.length;
    clickButtonContaining(translateKey('en', 'master.securityAccess.userDetail.revokeOtherSessions').text, {
      disabled: false,
    });
    confirmOpenPrivilegeDialog(translateKey('en', 'master.securityAccess.userDetail.revokeAll.confirm').text);
    await waitForExpect(() => expect(revokeAllSessions).toHaveBeenCalledWith('user-a', expect.any(Object)));
    await waitForExpect(() => expect(getUser.mock.calls.length).toBeGreaterThan(detailLoadsAfterMount));
    await waitForExpect(() => expect(listUserSessions.mock.calls.length).toBeGreaterThan(sessionLoadsAfterMount));
    await waitForExpect(() => expect(document.body.textContent).toContain('Current device'));
    expect(document.body.textContent).not.toContain('Other user-a');
  }, 20000);

  it('SEAL-C0-A: STEP_UP stored then detail read fails then MFA UI continues without extra mutations', async () => {
    const mfaConfirm = translateKey('en', 'master.securityAccess.userDetail.mfaReset.confirm').text;
    const resetMfaLabel = translateKey('en', 'master.securityAccess.userDetail.resetMfa').text;
    const recoveryRemainingLabel = translateKey('en', 'master.securityAccess.userDetail.recoveryRemaining', {
      count: '5',
    }).text;
    const base = detailWithLifecycle('user-a', 'User A', 'ACTIVE', []);
    seedDetail({
      ...base,
      mfa: { ...base.mfa, enrolled: true, recoveryCodesRemaining: 5 },
      mfaState: 'ENABLED',
    });
    sessionsStore.set('user-a', sessionFixtures('user-a'));

    let failAuthoritativeRead = false;
    const getUserCallsBeforeRefresh = () => getUser.mock.calls.length;
    getUser.mockImplementation(async (id: string) => {
      if (failAuthoritativeRead) {
        throw new Error('authoritative read failed');
      }
      const row = readDetail(id);
      if (!row) throw new Error('missing');
      return row;
    });

    await renderUserDetailDrawerWithMfa('user-a');
    await waitForExpect(() => expect(document.body.textContent).toContain('User A'));
    vi.mocked(toast.success).mockClear();

    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    clickButtonContaining(resetMfaLabel);
    setControlledTextarea('privilege-reason', 'Governed reason 01');
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(1));
    await waitForExpect(() => expect(identityMutationsRef!.getPendingRetentionKind()).toBe('STEP_UP'));
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent('synqdrive:step-up-required', { detail: { action: 'MASTER_RESET_USER_MFA' } }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.querySelector('[data-testid="mfa-step-up-dialog"]')).toBeTruthy());
    const firstPayload = resetUserMfa.mock.calls[0][1];
    expect(typeof firstPayload?.idempotencyKey).toBe('string');
    expect(firstPayload!.idempotencyKey.length).toBeGreaterThan(0);
    const mutationsBeforeReadFail = countPrivilegedDrawerMutations();

    const detailReadsBefore = getUserCallsBeforeRefresh();
    failAuthoritativeRead = true;
    clickDrawerAuthoritativeRefresh();
    await waitForExpect(() => expect(getUser.mock.calls.length).toBeGreaterThan(detailReadsBefore));
    expect(countPrivilegedDrawerMutations()).toBe(mutationsBeforeReadFail);
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="detail-authoritative-stale-banner"]')).toBeTruthy(),
    );
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeTruthy(),
    );

    await assertMfaStepUpDialogVisibleAndConfirmClicked();
    await waitForExpect(() => expect(identityMutationsRef!.hasPending()).toBe(false));
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
    expect(countPrivilegedDrawerMutations()).toBe(mutationsBeforeReadFail);
    expect(resetUserMfa.mock.calls[0][1]).toEqual(firstPayload);
    expect(countMfaResetSuccessToasts()).toBe(0);

    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeTruthy(),
    );
    failAuthoritativeRead = false;
    await act(async () => {
      document.querySelector('[data-testid="read-refresh-retry-only"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain(recoveryRemainingLabel));
    await waitForExpect(() =>
      expect(document.querySelector('[data-testid="read-refresh-recovery-banner"]')).toBeFalsy(),
    );
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
    expect(countPrivilegedDrawerMutations()).toBe(mutationsBeforeReadFail);
    expect(countMfaResetSuccessToasts()).toBe(0);

    failAuthoritativeRead = false;
    patchDetail('user-a', (d) => {
      d.mfa = { ...d.mfa, enrolled: true, recoveryCodesRemaining: 0 };
      d.mfaState = 'DISABLED';
    });
    clickDrawerAuthoritativeRefresh();
    await waitForExpect(() =>
      expect(
        Array.from(document.querySelectorAll('button')).some((b) => (b.textContent ?? '').includes(resetMfaLabel)),
      ).toBe(true),
    );
    resetUserMfa.mockResolvedValueOnce(undefined);
    clickButtonContaining(resetMfaLabel);
    setControlledTextarea('privilege-reason', 'Governed reason 02');
    confirmOpenPrivilegeDialog(mfaConfirm);
    await waitForExpect(() => expect(resetUserMfa).toHaveBeenCalledTimes(2));
    await waitForExpect(() => expect(countMfaResetSuccessToasts()).toBe(1));
    const freshPayload = resetUserMfa.mock.calls[1][1];
    expect(typeof freshPayload?.idempotencyKey).toBe('string');
    expect(freshPayload!.idempotencyKey.length).toBeGreaterThan(0);
    expect(freshPayload?.idempotencyKey).not.toBe(firstPayload?.idempotencyKey);
    expect(freshPayload?.reason).toBe('Governed reason 02');
  }, 35000);

  it('SEAL-C0-B: registered A→B→A refresh shares current promise; obsolete A1 cannot release ownership', async () => {
    type BroadListPayload = {
      data: {
        id: string;
        name: string;
        email: string;
        mfaState: 'DISABLED';
        attentionCodes: readonly [];
        accountState: 'ACTIVE';
        platformRole: null;
        role: string;
        lastActive: string;
        organizationId: string;
        organizationName: string;
        status: string;
        activeSessionCount: number;
      }[];
      meta: { total: number; totalPages: number };
    };
    const broadRow = {
      id: 'u-broad',
      name: 'Broad User',
      email: 'broad@test',
      mfaState: 'DISABLED' as const,
      attentionCodes: [] as const,
      accountState: 'ACTIVE' as const,
      platformRole: null,
      role: 'Worker',
      lastActive: '2024-01-01',
      organizationId: '',
      organizationName: '',
      status: 'ACTIVE',
      activeSessionCount: 0,
    };
    const needleRow = { ...broadRow, id: 'u-needle', name: 'Needle User', email: 'needle@test' };
    const deferredBroadRefresh: {
      releaseA1: ((v: BroadListPayload) => void) | null;
      releaseA2: ((v: BroadListPayload) => void) | null;
    } = { releaseA1: null, releaseA2: null };
    let stallBroadRefresh: 'a1' | 'a2' | null = null;

    listUsers.mockImplementation(async (query: { search?: string }) => {
      if (query.search === 'needle') {
        return { data: [needleRow], meta: { totalPages: 1, total: 1 } };
      }
      if (stallBroadRefresh === 'a1') {
        stallBroadRefresh = null;
        return new Promise<BroadListPayload>((res) => {
          deferredBroadRefresh.releaseA1 = (v) => {
            res(v);
          };
        });
      }
      if (stallBroadRefresh === 'a2') {
        stallBroadRefresh = null;
        return new Promise<BroadListPayload>((res) => {
          deferredBroadRefresh.releaseA2 = (v) => {
            res(v);
          };
        });
      }
      return { data: [broadRow], meta: { totalPages: 1, total: 1 } };
    });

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
    await waitForExpect(() => expect(document.body.textContent).toContain('Broad User'));

    stallBroadRefresh = 'a1';
    const a1 = listRefreshRef?.();
    const input = document.body.querySelector('input[type="search"]') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setter?.call(input, 'needle');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 350));
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Needle User'));
    void listRefreshRef?.();

    await act(async () => {
      setter?.call(input, '');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 350));
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Broad User'));

    stallBroadRefresh = 'a2';
    const a2 = listRefreshRef?.();
    const listCallsBeforeDedup = listUsers.mock.calls.length;
    void listRefreshRef?.();
    expect(listUsers.mock.calls.length).toBe(listCallsBeforeDedup);

    deferredBroadRefresh.releaseA1?.({
      data: [{ ...broadRow, name: 'Obsolete Broad From A1' }],
      meta: { totalPages: 1, total: 1 },
    });
    await act(async () => {
      await a1;
      await Promise.resolve();
    });
    expect(document.body.textContent).not.toContain('Obsolete Broad From A1');

    deferredBroadRefresh.releaseA2?.({
      data: [{ ...broadRow, name: 'Authoritative Broad A2' }],
      meta: { totalPages: 1, total: 1 },
    });
    await act(async () => {
      await a2;
      await Promise.resolve();
    });
    await waitForExpect(() => expect(document.body.textContent).toContain('Authoritative Broad A2'));
  }, 25000);
});