// @vitest-environment happy-dom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider, translateKey } from '../../i18n/LanguageContext';
import { AppThemeProvider } from '../../context/AppThemeContext';
import { MembershipGovernanceSection } from './components/MembershipGovernanceSection';
import { GlobalAccountLifecyclePanel } from './components/GlobalAccountLifecyclePanel';
import { EffectiveAccessDrawer } from './components/EffectiveAccessDrawer';
import type {
  GovernanceGlobalLifecycleAction,
  GovernanceUserDetailDto,
  GovernanceUserMembershipDto,
} from './types';
import { REFRESH_AFTER_MEMBERSHIP_CHANGE } from './security-access-authoritative-refresh';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';
import {
  clickButtonContaining,
  confirmOpenPrivilegeDialog,
  setControlledTextarea,
  userDetailFixture,
  waitForExpect,
} from './components/user-detail-drawer.ui-test-utils';
import * as transport from '../../lib/auth-api-transport';
import * as stepUpScope from '../master-step-up-retry-scope';
import { buildSyntheticAccessJwt } from '../../lib/access-jwt-claims';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import { resetMfaStepUpAdmissionForTests } from '../../lib/mfa-step-up-admission';

const listOperational = vi.hoisted(() => vi.fn());
const listOrgRoles = vi.hoisted(() => vi.fn());
const assignMembership = vi.hoisted(() => vi.fn());
const inviteMembership = vi.hoisted(() => vi.fn());
const suspendMembership = vi.hoisted(() => vi.fn());
const reactivateMembership = vi.hoisted(() => vi.fn());
const removeMembership = vi.hoisted(() => vi.fn());
const changeMembershipRole = vi.hoisted(() => vi.fn());
const deactivateGlobalAccount = vi.hoisted(() => vi.fn());
const suspendGlobalAccount = vi.hoisted(() => vi.fn());
const reactivateGlobalAccount = vi.hoisted(() => vi.fn());
const getMembershipRoleAccess = vi.hoisted(() => vi.fn());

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
          assignMembership: (...a: unknown[]) => assignMembership(...a),
          inviteMembership: (...a: unknown[]) => inviteMembership(...a),
          suspendMembership: (...a: unknown[]) => suspendMembership(...a),
          reactivateMembership: (...a: unknown[]) => reactivateMembership(...a),
          removeMembership: (...a: unknown[]) => removeMembership(...a),
          changeMembershipRole: (...a: unknown[]) => changeMembershipRole(...a),
          deactivateGlobalAccount: (...a: unknown[]) => deactivateGlobalAccount(...a),
          suspendGlobalAccount: (...a: unknown[]) => suspendGlobalAccount(...a),
          reactivateGlobalAccount: (...a: unknown[]) => reactivateGlobalAccount(...a),
          getMembershipRoleAccess: (...a: unknown[]) => getMembershipRoleAccess(...a),
          listOrgRoles: (...a: unknown[]) => listOrgRoles(...a),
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
  return {
    ...actual,
    newIdempotencyKey: (prefix: string) => `${prefix}-key-${++n}`,
  };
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
  vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
}

let identityMutationsRef: ReturnType<typeof useMasterIdentityPrivilegedMutations> | null = null;
let activeRoot: Root | null = null;

function govMembership(memId: string, orgId: string, orgName: string, status = 'ACTIVE'): GovernanceUserMembershipDto {
  return {
    membershipId: memId,
    organizationId: orgId,
    organizationName: orgName,
    organizationStatus: 'ACTIVE',
    organizationRoleId: 'role-worker',
    role: 'WORKER',
    roleLabel: 'Worker',
    status,
  };
}

function detailWithMemberships(memberships: GovernanceUserMembershipDto[]): GovernanceUserDetailDto {
  return { ...userDetailFixture('user-a', 'Display user-a'), memberships };
}

function MembershipHarness({
  memberships,
  onChanged = vi.fn(async () => undefined),
}: {
  memberships: GovernanceUserMembershipDto[];
  onChanged?: (scope?: unknown) => void | Promise<void>;
}) {
  const identityMutations = useMasterIdentityPrivilegedMutations();
  identityMutationsRef = identityMutations;
  return createElement(MembershipGovernanceSection, {
    userId: 'user-a',
    detail: detailWithMemberships(memberships),
    drawerGeneration: 1,
    identityMutations,
    isMutationTargetCurrent: (tid, gen) => tid === 'user-a' && gen === 1,
    onChanged,
  });
}

async function renderMembership(
  memberships: GovernanceUserMembershipDto[],
  onChanged?: () => void | Promise<void>,
) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  activeRoot = createRoot(host);
  await act(async () => {
    activeRoot!.render(
      createElement(
        AppThemeProvider,
        null,
        createElement(LanguageProvider, null, createElement(MembershipHarness, { memberships, onChanged })),
      ),
    );
  });
  await waitForExpect(() => expect(identityMutationsRef).toBeTruthy());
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

beforeEach(() => {
  setupMembershipMfaAuth();
  listOperational.mockReset();
  listOrgRoles.mockReset();
  assignMembership.mockReset();
  inviteMembership.mockReset();
  suspendMembership.mockReset();
  reactivateMembership.mockReset();
  removeMembership.mockReset();
  changeMembershipRole.mockReset();
  listOperational.mockResolvedValue({
    data: [{ id: 'org-1', companyName: 'Org One', orgStatus: 'ACTIVE' }],
    meta: { totalPages: 1 },
  });
  listOrgRoles.mockResolvedValue({
    data: [{ id: 'role-1', name: 'Admin', organizationId: 'org-1' }],
    meta: { totalPages: 1 },
  });
});

afterEach(() => {
  activeRoot?.unmount();
  activeRoot = null;
  document.body.innerHTML = '';
  identityMutationsRef = null;
});

describe('SEAL-B2 functional harness', () => {
  it('B2: failed organization role discovery disables assign confirmation', async () => {
    listOrgRoles.mockRejectedValueOnce(new Error('roles down'));
    assignMembership.mockResolvedValue({ ok: true });
    await renderMembership([]);
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.assign.action').text);
    await waitForExpect(() => expect(listOperational).toHaveBeenCalled());
    await pickSelectOption(0, 'Org One');
    await waitForExpect(() => expect(document.querySelector('[data-testid="assign-invite-roles-error"]')).toBeTruthy());
    const confirm = document.querySelector('[data-testid="membership-assign-confirm"]') as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    confirm.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(assignMembership).not.toHaveBeenCalled();
  });

  it('B2: direct assign dispatches canonical payload and refreshes', async () => {
    assignMembership.mockResolvedValue({ membershipId: 'mem-new' });
    const onChanged = vi.fn(async () => undefined);
    await renderMembership([], onChanged);
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.assign.action').text);
    await waitForExpect(() => expect(listOperational).toHaveBeenCalled());
    await pickSelectOption(0, 'Org One');
    await waitForExpect(() => expect(listOrgRoles).toHaveBeenCalled());
    clickButtonContaining(confirmLabel);
    await waitForExpect(() => expect(assignMembership).toHaveBeenCalledTimes(1));
    expect(assignMembership.mock.calls[0][0]).toBe('user-a');
    expect(assignMembership.mock.calls[0][1]).toMatchObject({
      organizationId: 'org-1',
      membershipRole: 'WORKER',
    });
    await waitForExpect(() => expect(onChanged).toHaveBeenCalled());
  });

  it('B2: membership reactivate success dispatches canonical membership target', async () => {
    reactivateMembership.mockResolvedValue({ ok: true });
    const onChanged = vi.fn(async (_scope?: typeof REFRESH_AFTER_MEMBERSHIP_CHANGE) => undefined);
    const suspended = govMembership('mem-s', 'org-s', 'Org S', 'SUSPENDED');
    await renderMembership([suspended], onChanged);
    const reactivateLabel = translateKey('en', 'master.securityAccess.governance.membership.reactivate.action').text;
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    const row = document.querySelector('[data-testid="membership-row-mem-s"]')!;
    act(() =>
      Array.from(row.querySelectorAll('button'))
        .find((b) => (b.textContent ?? '').includes(reactivateLabel))!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    await waitForExpect(() => expect(document.body.querySelector('[role="dialog"]')).toBeTruthy());
    confirmOpenPrivilegeDialog(confirmLabel);
    await waitForExpect(() =>
      expect(reactivateMembership).toHaveBeenCalledWith('user-a', 'mem-s', expect.objectContaining({ idempotencyKey: expect.any(String) })),
    );
    await waitForExpect(() => expect(onChanged).toHaveBeenCalled());
    expect(onChanged.mock.calls[0]?.[0]).toEqual(REFRESH_AFTER_MEMBERSHIP_CHANGE);
  });

  it('B2: membership remove success dispatches governed reason payload', async () => {
    removeMembership.mockResolvedValue({ ok: true });
    const onChanged = vi.fn(async () => undefined);
    const active = govMembership('mem-r', 'org-r', 'Org R', 'ACTIVE');
    await renderMembership([active], onChanged);
    const removeLabel = translateKey('en', 'master.securityAccess.governance.membership.remove.action').text;
    const confirmLabel = translateKey('en', 'master.securityAccess.common.confirm').text;
    const row = document.querySelector('[data-testid="membership-row-mem-r"]')!;
    act(() =>
      Array.from(row.querySelectorAll('button'))
        .find((b) => (b.textContent ?? '').includes(removeLabel))!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    await waitForExpect(() => expect(document.body.querySelector('[role="dialog"]')).toBeTruthy());
    setControlledTextarea('privilege-reason', 'Governed removal reason 01');
    confirmOpenPrivilegeDialog(confirmLabel);
    await waitForExpect(() =>
      expect(removeMembership).toHaveBeenCalledWith(
        'user-a',
        'mem-r',
        expect.objectContaining({ reason: 'Governed removal reason 01' }),
      ),
    );
    await waitForExpect(() => expect(onChanged).toHaveBeenCalled());
  });

  it('B2: global deactivate submits through real B1 executor', async () => {
    deactivateGlobalAccount.mockResolvedValue({ ok: true });
    const onChanged = vi.fn(async () => undefined);
    const permitted: GovernanceGlobalLifecycleAction[] = ['GLOBAL_DEACTIVATE', 'GLOBAL_SUSPEND'];
    const detail = {
      ...userDetailFixture('user-a', 'User A'),
      globalAccountLifecycle: {
        globalAccountStatus: 'ACTIVE' as const,
        globalAccountEligible: true,
        platformAccessUsable: true,
        hasActiveMembershipRows: true,
        organizationAccessUsable: true,
        allowedActions: permitted,
        lifecycleActionsPermitted: permitted,
      },
    };
    await renderMembership([]);
    const identityMutations = identityMutationsRef!;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(
          AppThemeProvider,
          null,
          createElement(LanguageProvider, null,
            createElement(GlobalAccountLifecyclePanel, {
              userId: 'user-a',
              detail,
              drawerGeneration: 1,
              identityMutations,
              isMutationTargetCurrent: () => true,
              onChanged,
            }),
          ),
        ),
      );
    });
    act(() => {
      document.querySelector('[data-testid="global-lifecycle-deactivate"]')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
    });
    await waitForExpect(() => expect(document.body.querySelector('[role="dialog"]')).toBeTruthy());
    setControlledTextarea('privilege-reason', 'Deactivate governed reason 01');
    confirmOpenPrivilegeDialog(
      translateKey('en', 'master.securityAccess.governance.global.deactivate.confirm').text,
    );
    await waitForExpect(() => expect(deactivateGlobalAccount).toHaveBeenCalledWith('user-a', expect.any(Object)));
    await waitForExpect(() => expect(onChanged).toHaveBeenCalled());
    root.unmount();
  });

  it('B2: closed assign dialog ignores delayed organization response', async () => {
    let resolveOrgs!: (v: unknown) => void;
    listOperational.mockImplementationOnce(
      () =>
        new Promise((res) => {
          resolveOrgs = res;
        }),
    );
    await renderMembership([]);
    clickButtonContaining(translateKey('en', 'master.securityAccess.governance.membership.assign.action').text);
    await waitForExpect(() => expect(listOperational).toHaveBeenCalled());
    clickButtonContaining(translateKey('en', 'master.securityAccess.common.cancel').text);
    await waitForExpect(() => expect(document.body.querySelector('[role="dialog"]')).toBeFalsy());
    await act(async () => {
      resolveOrgs({
        data: [{ id: 'org-late', companyName: 'Late Org', orgStatus: 'ACTIVE' }],
        meta: { totalPages: 1 },
      });
      await Promise.resolve();
    });
    await new Promise((r) => setTimeout(r, 30));
    expect(document.body.textContent ?? '').not.toContain('Late Org');
  });

  it('B2: effective access drawer renders authoritative and runtime projections', async () => {
    getMembershipRoleAccess.mockResolvedValue({
      targetUserId: 'user-a',
      membershipId: 'mem-a',
      organization: { id: 'org-a', name: 'Org A', status: 'ACTIVE' },
      globalIdentity: { id: 'user-a', status: 'ACTIVE', platformRole: 'USER' },
      membership: { id: 'mem-a', status: 'ACTIVE', membershipRole: 'WORKER' },
      organizationRole: { id: 'role-1', name: 'Worker', membershipRole: 'WORKER' },
      effectiveRoleVersion: 3,
      permissions: {
        configuredAssigned: { trips: { read: true } },
        roleVersionDerived: { trips: { read: true, export: false } },
        configuredOverrideProjection: { damages: { write: true } },
        effective: { trips: { read: true } },
        runtimeGuardEffective: { trips: { read: true } },
        authoritativeEffective: { trips: { read: true }, damages: { write: true } },
        usableAccess: true,
        membershipActive: true,
        privilegedCapabilities: ['MASTER_USER_MANAGEMENT'],
        deniedCapabilities: ['billing.manage'],
        decisionReasons: ['deny:membership-status:ACTIVE'],
        overridesEnforcedByRuntimeAuthority: false,
        storedInactiveOverrides: [{ id: 'ov-1', moduleKey: 'billing', effect: 'DENY' }],
      },
    });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const membership = govMembership('mem-a', 'org-a', 'Org A');
    await act(async () => {
      root.render(
        createElement(
          AppThemeProvider,
          null,
          createElement(LanguageProvider, null,
            createElement(EffectiveAccessDrawer, {
              userId: 'user-a',
              membership,
              open: true,
              dataRevision: 0,
              onOpenChange: () => undefined,
            }),
          ),
        ),
      );
    });
    await waitForExpect(() => expect(document.querySelector('[data-testid="effective-access-panel"]')).toBeTruthy());
    expect(document.querySelector('[data-testid="authoritative-effective-list"]')?.textContent).toContain('damages');
    expect(document.querySelector('[data-testid="runtime-effective-list"]')?.textContent).toContain('trips');
    expect(document.querySelector('[data-testid="effective-access-inactive-overrides"]')?.textContent).toContain(
      'billing',
    );
    expect(document.querySelector('[data-testid="effective-access-decision-reasons"]')?.textContent).toContain(
      'deny:membership-status:ACTIVE',
    );
    expect(document.querySelector('[data-testid="effective-access-override-limitation"]')).toBeTruthy();
    root.unmount();
  });

  it('B2: malformed effective access response fails closed', async () => {
    getMembershipRoleAccess.mockResolvedValue({
      targetUserId: 'user-a',
      membershipId: 'mem-a',
    });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const membership = govMembership('mem-a', 'org-a', 'Org A');
    await act(async () => {
      root.render(
        createElement(
          AppThemeProvider,
          null,
          createElement(LanguageProvider, null,
            createElement(EffectiveAccessDrawer, {
              userId: 'user-a',
              membership,
              open: true,
              dataRevision: 0,
              onOpenChange: () => undefined,
            }),
          ),
        ),
      );
    });
    await waitForExpect(() =>
      expect(document.body.textContent).toContain('MALFORMED_RESPONSE'),
    );
    expect(document.querySelector('[data-testid="effective-access-panel"]')).toBeFalsy();
    root.unmount();
  });

});