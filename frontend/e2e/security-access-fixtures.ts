import type { Page, Route } from '@playwright/test';
import { installMasterSidebarMocks, seedMasterSidebarAuth } from './master-sidebar-v1-fixtures';

export const SA_FIXTURE_USER_A = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: 'Fixture User A',
  email: 'fixture-a@synqdrive.test',
};

export const SA_FIXTURE_USER_B = {
  id: '00000000-0000-4000-8000-0000000000b2',
  name: 'Fixture User B',
  email: 'fixture-b@synqdrive.test',
};

export const SA_FIXTURE_USER_INACTIVE = {
  id: '00000000-0000-4000-8000-0000000000c4',
  name: 'Inactive Fixture',
  email: 'inactive@synqdrive.test',
};

export const SA_FIXTURE_USER_SUSPENDED = {
  id: '00000000-0000-4000-8000-0000000000c5',
  name: 'Suspended Fixture',
  email: 'suspended@synqdrive.test',
};

export const SA_AUDIT_FIXTURE_ID = '00000000-0000-4000-8000-00000000a001';

export const SA_FIXTURE_MEMBERSHIP_ID = '00000000-0000-4000-8000-00000000m1';

let saFixtureRoleAccessVersion = 'v1';

export function resetSecurityAccessMembershipFixtures() {
  saFixtureRoleAccessVersion = 'v1';
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

function listItem(id: string, name: string, email: string, accountState = 'ACTIVE') {
  return {
    id,
    name,
    email,
    role: 'Member',
    platformRole: null,
    accountState,
    mfaState: 'ENABLED',
    attentionCodes: [],
    lastActive: '2024-06-01T00:00:00Z',
  };
}

type LifecycleOpts = {
  globalAccountStatus?: string;
  allowedActions?: Array<'GLOBAL_DEACTIVATE' | 'GLOBAL_SUSPEND' | 'GLOBAL_REACTIVATE'>;
  privilegedAudit?: boolean;
};

function membershipRoleAccess(userId: string, membershipId: string) {
  const isV2 = saFixtureRoleAccessVersion === 'v2';
  return {
    targetUserId: userId,
    membershipId,
    organization: { id: 'org-fixture-1', name: 'Fixture Org', status: 'ACTIVE' },
    globalIdentity: { id: userId, status: 'ACTIVE', platformRole: 'USER' },
    membership: { id: membershipId, status: 'ACTIVE', membershipRole: 'WORKER' },
    organizationRole: {
      id: isV2 ? 'role-fixture-admin' : 'role-fixture-1',
      name: isV2 ? 'Admin' : 'Worker template',
      membershipRole: 'WORKER',
    },
    effectiveRoleVersion: { version: saFixtureRoleAccessVersion },
    permissions: {
      configuredAssigned: { trips: { read: true } },
      roleVersionDerived: isV2 ? { settings: { manage: true } } : { trips: { read: true } },
      configuredOverrideProjection: {},
      effective: isV2 ? { settings: { manage: true } } : { trips: { read: true } },
      runtimeGuardEffective: isV2 ? { settings: { manage: true } } : { trips: { read: true } },
      authoritativeEffective: isV2 ? { settings: { manage: true } } : { trips: { read: true } },
      usableAccess: true,
      membershipActive: true,
      privilegedCapabilities: [],
      deniedCapabilities: [],
      decisionReasons: isV2 ? ['ROLE_VERSION_ADVANCED'] : [],
      overridesEnforcedByRuntimeAuthority: false,
      storedInactiveOverrides: [],
    },
  };
}

function userDetail(id: string, name: string, email: string, lifecycleOpts?: LifecycleOpts) {
  const globalAccountStatus = lifecycleOpts?.globalAccountStatus ?? 'ACTIVE';
  const allowedActions = lifecycleOpts?.allowedActions ?? ['GLOBAL_DEACTIVATE', 'GLOBAL_SUSPEND'];
  const platformUsable = globalAccountStatus === 'ACTIVE';
  return {
    ...listItem(id, name, email, globalAccountStatus),
    createdAt: '2024-01-01T00:00:00Z',
    globalAccountStatus,
    platformAccessUsable: platformUsable,
    globalAccountLifecycle: {
      globalAccountStatus,
      globalAccountEligible: globalAccountStatus !== 'SUSPENDED',
      platformAccessUsable: platformUsable,
      hasActiveMembershipRows: globalAccountStatus === 'ACTIVE',
      organizationAccessUsable: platformUsable,
      allowedActions,
      lifecycleActionsPermitted: allowedActions,
    },
    globalProfile: {
      name,
      firstName: name.split(' ')[0] ?? null,
      lastName: name.split(' ').slice(1).join(' ') || null,
      phone: null,
      mobile: null,
      address: null,
      language: 'en',
      timezone: 'Europe/Berlin',
      dateFormat: 'DD.MM.YYYY',
    },
    memberships:
      id === SA_FIXTURE_USER_A.id
        ? [
            {
              membershipId: SA_FIXTURE_MEMBERSHIP_ID,
              organizationId: 'org-fixture-1',
              organizationName: 'Fixture Org',
              organizationStatus: 'ACTIVE',
              organizationRoleId: 'role-fixture-1',
              role: 'WORKER',
              roleLabel: 'Worker',
              status: 'ACTIVE',
            },
          ]
        : [],
    mfa: {
      enrolled: true,
      factorTypes: ['totp'],
      recoveryCodesRemaining: 2,
      enrollmentRequired: false,
      stepUpEnforced: true,
    },
    recentPrivilegedActivity: lifecycleOpts?.privilegedAudit
      ? [
          {
            id: SA_AUDIT_FIXTURE_ID,
            description: 'MFA reset (fixture)',
            createdAt: '2024-06-03T10:00:00Z',
          },
        ]
      : [],
  };
}

function sessionRows(userId: string) {
  return [
    {
      id: `${userId}-sess-current`,
      device: 'E2E Current',
      browser: 'Chromium',
      os: 'Linux',
      ipAddress: '203.0.113.10',
      current: true,
      createdAt: '2024-01-01T00:00:00Z',
      lastUsedAt: '2024-06-01T00:00:00Z',
    },
    {
      id: `${userId}-sess-other`,
      device: 'E2E Other',
      browser: 'Firefox',
      os: 'macOS',
      ipAddress: '203.0.113.11',
      current: false,
      createdAt: '2024-01-02T00:00:00Z',
      lastUsedAt: '2024-06-02T00:00:00Z',
    },
  ];
}

export async function installSecurityAccessMocks(page: Page) {
  resetSecurityAccessMembershipFixtures();
  await installMasterSidebarMocks(page);
  await page.route('**/api/v1/admin/activity-log/**', async (route) => {
    const url = route.request().url();
    if (url.includes(SA_AUDIT_FIXTURE_ID)) {
      return json(route, {
        id: SA_AUDIT_FIXTURE_ID,
        action: 'MFA_RESET_OTHER_USER',
        result: 'SUCCESS',
        level: 'SECURITY',
        createdAt: '2024-06-03T10:00:00Z',
        actorUserId: 'actor-fixture',
        actorEmail: 'admin@fixture.test',
        targetUserId: SA_FIXTURE_USER_A.id,
        targetEmail: SA_FIXTURE_USER_A.email,
        organizationId: null,
        metadata: { reason: 'fixture' },
      });
    }
    return json(route, { data: [], meta: { total: 0, page: 1, limit: 25, totalPages: 1 } });
  });
  await page.route('**/api/v1/admin/organizations/operational**', async (route) => {
    return json(route, {
      data: [{ id: 'org-fixture-1', companyName: 'Fixture Org', orgStatus: 'ACTIVE' }],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
  });
  const orgRoleFixture = (id: string, name: string, organizationId: string) => ({
    id,
    name,
    scope: 'organization' as const,
    organizationId,
    organizationName: 'Fixture Org',
    type: 'custom' as const,
    userCount: 1,
    criticalCapabilities: [],
  });
  await page.route('**/api/v1/admin/security/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }
    if (url.includes('/admin/security/attention-summary')) {
      return json(route, { total: 0, topItems: [], byCode: {}, generatedAt: new Date().toISOString() });
    }
    if (url.match(/\/admin\/security\/users\/?$/) && method === 'POST') {
      const body = route.request().postDataJSON() as { email?: string; firstName?: string; lastName?: string };
      return json(
        route,
        {
          user: {
            id: '00000000-0000-4000-8000-0000000000c3',
            email: body.email ?? 'new@fixture.test',
            name: [body.firstName, body.lastName].filter(Boolean).join(' ') || null,
            firstName: body.firstName ?? null,
            lastName: body.lastName ?? null,
            status: 'ACTIVE',
            platformRole: 'USER',
          },
          onboarding: {
            identityCreated: true,
            invitationPersisted: false,
            deliveryRequested: false,
            deliveryConfirmed: false,
            accountReadyForAuthentication: false,
          },
        },
        201,
      );
    }
    if (url.includes('/admin/security/users') && method === 'GET' && !url.match(/\/users\/[^/?]+/)) {
      const parsed = new URL(url);
      const pageNum = Number(parsed.searchParams.get('page') ?? '1');
      const search = (parsed.searchParams.get('search') ?? '').toLowerCase();
      const platformRole = parsed.searchParams.get('platformRole');
      const all = [
        listItem(SA_FIXTURE_USER_A.id, SA_FIXTURE_USER_A.name, SA_FIXTURE_USER_A.email),
        listItem(SA_FIXTURE_USER_B.id, SA_FIXTURE_USER_B.name, SA_FIXTURE_USER_B.email),
        listItem(
          SA_FIXTURE_USER_INACTIVE.id,
          SA_FIXTURE_USER_INACTIVE.name,
          SA_FIXTURE_USER_INACTIVE.email,
          'INACTIVE',
        ),
        listItem(
          SA_FIXTURE_USER_SUSPENDED.id,
          SA_FIXTURE_USER_SUSPENDED.name,
          SA_FIXTURE_USER_SUSPENDED.email,
          'SUSPENDED',
        ),
      ];
      const masterAdminRow = {
        ...listItem(
          '00000000-0000-4000-8000-0000000000d6',
          'Fixture Master Admin',
          'master-admin@synqdrive.test',
        ),
        platformRole: 'MASTER_ADMIN',
      };
      const scoped = platformRole === 'MASTER_ADMIN' ? [masterAdminRow] : all;
      const filtered = search
        ? scoped.filter((u) => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search))
        : scoped;
      const pageSize = 1;
      const start = (pageNum - 1) * pageSize;
      const slice = filtered.slice(start, start + pageSize);
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      return json(route, {
        data: slice,
        meta: { total: filtered.length, page: pageNum, limit: pageSize, totalPages },
      });
    }
    const createdUserId = '00000000-0000-4000-8000-0000000000c3';
    if (
      url.includes(`/admin/security/users/${createdUserId}`) &&
      !url.includes('/sessions') &&
      method === 'PATCH'
    ) {
      const patch = route.request().postDataJSON() as Record<string, unknown>;
      const base = userDetail(createdUserId, 'New Fixture', 'new-user@fixture.test');
      return json(route, {
        user: { id: createdUserId, email: 'new-user@fixture.test', name: patch.name ?? base.globalProfile.name },
        globalProfile: {
          ...base.globalProfile,
          ...(patch as object),
        },
      });
    }
    if (url.includes(`/admin/security/users/${createdUserId}`) && !url.includes('/sessions') && method === 'GET') {
      return json(route, userDetail(createdUserId, 'New Fixture', 'new-user@fixture.test'));
    }
    if (url.includes(`/admin/security/users/${SA_FIXTURE_USER_A.id}/memberships/${SA_FIXTURE_MEMBERSHIP_ID}/role-access`)) {
      return json(route, membershipRoleAccess(SA_FIXTURE_USER_A.id, SA_FIXTURE_MEMBERSHIP_ID));
    }
    if (
      url.includes(`/admin/security/users/${SA_FIXTURE_USER_A.id}/memberships/${SA_FIXTURE_MEMBERSHIP_ID}/role`) &&
      method === 'POST'
    ) {
      saFixtureRoleAccessVersion = 'v2';
      return json(route, { ok: true });
    }
    if (url.includes(`/admin/security/users/${SA_FIXTURE_USER_A.id}`) && !url.includes('/sessions')) {
      return json(
        route,
        userDetail(SA_FIXTURE_USER_A.id, SA_FIXTURE_USER_A.name, SA_FIXTURE_USER_A.email, {
          privilegedAudit: true,
        }),
      );
    }
    if (url.includes(`/admin/security/users/${SA_FIXTURE_USER_B.id}`) && !url.includes('/sessions')) {
      return json(route, userDetail(SA_FIXTURE_USER_B.id, SA_FIXTURE_USER_B.name, SA_FIXTURE_USER_B.email));
    }
    if (url.includes(`/admin/security/users/${SA_FIXTURE_USER_INACTIVE.id}`) && !url.includes('/sessions')) {
      return json(
        route,
        userDetail(
          SA_FIXTURE_USER_INACTIVE.id,
          SA_FIXTURE_USER_INACTIVE.name,
          SA_FIXTURE_USER_INACTIVE.email,
          {
            globalAccountStatus: 'INACTIVE',
            allowedActions: ['GLOBAL_REACTIVATE', 'GLOBAL_SUSPEND'],
          },
        ),
      );
    }
    if (url.includes(`/admin/security/users/${SA_FIXTURE_USER_SUSPENDED.id}`) && !url.includes('/sessions')) {
      return json(
        route,
        userDetail(
          SA_FIXTURE_USER_SUSPENDED.id,
          SA_FIXTURE_USER_SUSPENDED.name,
          SA_FIXTURE_USER_SUSPENDED.email,
          {
            globalAccountStatus: 'SUSPENDED',
            allowedActions: ['GLOBAL_REACTIVATE'],
          },
        ),
      );
    }
    if (url.includes('/admin/security/users/') && url.includes('/sessions')) {
      const userId = url.includes(SA_FIXTURE_USER_A.id) ? SA_FIXTURE_USER_A.id : SA_FIXTURE_USER_B.id;
      return json(route, sessionRows(userId));
    }
    return json(route, { data: [], meta: { total: 0, page: 1, limit: 25, totalPages: 1 } });
  });
  await page.route('**/api/v1/admin/security/org-roles**', async (route) => {
    const parsed = new URL(route.request().url());
    const organizationId = parsed.searchParams.get('organizationId') ?? 'org-fixture-1';
    return json(route, {
      data: [
        orgRoleFixture('role-fixture-1', 'Worker template', organizationId),
        orgRoleFixture('role-fixture-admin', 'Admin', organizationId),
      ],
      meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
  });
}

export async function seedMasterSecurityAccess(page: Page, theme: 'light' | 'dark' = 'light') {
  await seedMasterSidebarAuth(page, 'en');
  await page.addInitScript((th) => {
    localStorage.setItem('synqdrive-theme-preference', th);
  }, theme);
}