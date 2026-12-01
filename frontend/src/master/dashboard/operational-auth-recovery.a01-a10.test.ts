// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuth, getToken, type AuthUser } from '../../lib/auth';
import {
  beginAuthenticatedSession,
  resetAuthRefreshCoordinatorForTests,
} from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import { api, requestResult } from '../../lib/api';
import {
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getCachedOperationalDashboard,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';

const masterAdmin: AuthUser = {
  id: 'admin-a',
  email: 'a@test.io',
  name: 'A',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

const operationalPath = '/api/v1/admin/dashboard/operational';
const operationalBody = { ...productionOperationalDashboardFixture(), overallStatus: 'healthy' as const };

function stubFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo, init?: RequestInit) => handler(String(input), init)));
}

function authHeader(init?: RequestInit): string {
  const headers = init?.headers as Record<string, string> | undefined;
  return headers?.Authorization ?? headers?.authorization ?? '';
}

describe('Operational auth recovery matrix (A01–A10)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    __resetOperationalDashboardForTests();
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession();
    setAuth('expired-access', masterAdmin, 'refresh-token-1');
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    __resetOperationalDashboardForTests();
  });

  it('A01: HTTP 401 then canonical refresh and authorized retry succeeds', async () => {
    let refreshCalls = 0;
    stubFetch(async (url, init) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        return new Response(
          JSON.stringify({
            accessToken: 'new-access',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) {
        if (authHeader(init).includes('expired-access')) {
          return new Response('{}', { status: 401 });
        }
        return new Response(JSON.stringify(operationalBody), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    const result = await api.admin.dashboardOperational();
    expect(refreshCalls).toBe(1);
    expect(getToken()).toBe('new-access');
    expect(result.overallStatus).toBe('healthy');
  });

  it('A02: abort before recovery starts', async () => {
    const controller = new AbortController();
    stubFetch(async (url, init) => {
      if (url.includes(operationalPath) && authHeader(init).includes('expired-access')) {
        return new Response('{}', { status: 401 });
      }
      return new Response('{}', { status: 200 });
    });

    const promise = api.admin.dashboardOperational({ signal: controller.signal });
    controller.abort('test');
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(getToken()).toBe('expired-access');
  });

  it('A03: abort while token refresh is pending', async () => {
    const controller = new AbortController();
    let refreshHits = 0;
    stubFetch(async (url) => {
      if (url.includes('/auth/refresh')) {
        refreshHits += 1;
        await new Promise((r) => setTimeout(r, 50));
        return new Response(
          JSON.stringify({
            accessToken: 'new-access',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) return new Response('{}', { status: 401 });
      return new Response('{}', { status: 404 });
    });

    const promise = api.admin.dashboardOperational({ signal: controller.signal });
    await new Promise((r) => setTimeout(r, 5));
    expect(refreshHits).toBe(1);
    controller.abort('during-refresh');
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(getToken()).toBe('new-access');
  });

  it('A04: abort immediately before retry dispatch', async () => {
    const controller = new AbortController();
    let authorizedRetryCalls = 0;
    stubFetch(async (url, init) => {
      if (url.includes('/auth/refresh')) {
        queueMicrotask(() => controller.abort('before-retry-dispatch'));
        return new Response(
          JSON.stringify({
            accessToken: 'new-access',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) {
        if (authHeader(init).includes('expired-access')) return new Response('{}', { status: 401 });
        if (authHeader(init).includes('new-access')) {
          authorizedRetryCalls += 1;
          return new Response(JSON.stringify(operationalBody), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('{}', { status: 404 });
    });

    await expect(api.admin.dashboardOperational({ signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(authorizedRetryCalls).toBe(0);
    expect(getToken()).toBe('new-access');
  });

  it('A05: superseded dashboard request during shared authentication refresh', async () => {
    let refreshCalls = 0;
    let releaseRefresh!: () => void;
    const refreshStarted = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });
    stubFetch(async (url, init) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        await refreshStarted;
        await new Promise((r) => setTimeout(r, 20));
        return new Response(
          JSON.stringify({
            accessToken: 'new-access',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) {
        if (authHeader(init).includes('expired-access')) return new Response('{}', { status: 401 });
        return new Response(JSON.stringify({ ...operationalBody, overallStatus: 'warning' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    const stale = fetchOperationalDashboard(true);
    const current = fetchOperationalDashboard(true);
    await vi.waitFor(() => expect(refreshCalls).toBe(1));
    releaseRefresh();
    await current;
    await stale;
    expect(refreshCalls).toBe(1);
    expect(getCachedOperationalDashboard().data?.overallStatus).toBe('warning');
  });

  it('A06: two consumers share refresh; one aborts, one completes', async () => {
    let refreshCalls = 0;
    let releaseRefresh!: () => void;
    const refreshReady = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });
    const controller = new AbortController();
    stubFetch(async (url, init) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        await refreshReady;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(
          JSON.stringify({
            accessToken: 'new-access',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) {
        if (authHeader(init).includes('expired-access')) return new Response('{}', { status: 401 });
        return new Response(JSON.stringify(operationalBody), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    const aborted = api.admin.dashboardOperational({ signal: controller.signal });
    const completed = api.admin.dashboardOperational();
    await vi.waitFor(() => expect(refreshCalls).toBe(1));
    releaseRefresh();
    await new Promise((r) => setTimeout(r, 2));
    controller.abort('shared-refresh');
    await expect(aborted).rejects.toMatchObject({ name: 'AbortError' });
    await expect(completed).resolves.toMatchObject({ overallStatus: 'healthy' });
    expect(refreshCalls).toBe(1);
    expect(getToken()).toBe('new-access');
  });

  it('A07: logout during refresh does not apply stale tokens', async () => {
    let refreshCalls = 0;
    let releaseRefresh!: () => void;
    const refreshGate = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });
    stubFetch(async (url) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        await refreshGate;
        return new Response(
          JSON.stringify({
            accessToken: 'stale-win',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) return new Response('{}', { status: 401 });
      return new Response('{}', { status: 404 });
    });

    const pending = api.admin.dashboardOperational();
    await vi.waitFor(() => expect(refreshCalls).toBe(1));
    clearAuthSession(false);
    releaseRefresh();
    await expect(pending).rejects.toThrow();
    expect(getToken()).toBeNull();
    expect(getToken()).not.toBe('stale-win');
  });

  it('A08: account switch during refresh keeps new session', async () => {
    let refreshCalls = 0;
    let releaseRefresh!: () => void;
    const refreshGate = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });
    stubFetch(async (url) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        await refreshGate;
        return new Response(
          JSON.stringify({
            accessToken: 'stale-win',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) return new Response('{}', { status: 401 });
      return new Response('{}', { status: 404 });
    });

    const pending = api.admin.dashboardOperational();
    await vi.waitFor(() => expect(refreshCalls).toBe(1));
    beginAuthenticatedSession();
    setAuth('switched-access', masterAdmin, 'switched-refresh');
    releaseRefresh();
    await expect(pending).rejects.toThrow();
    expect(getToken()).toBe('switched-access');
    expect(getToken()).not.toBe('stale-win');
  });

  it('A09: aborted caller cannot mutate newer session state after 401 refresh race', async () => {
    __setOperationalDashboardForTests(
      { ...operationalBody, overallStatus: 'healthy' },
      Date.now(),
      buildOperationalDashboardIdentity(masterAdmin),
    );
    stubFetch(async (url, init) => {
      if (url.includes('/auth/refresh')) {
        await new Promise((r) => setTimeout(r, 25));
        return new Response(
          JSON.stringify({
            accessToken: 'new-access',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) {
        if (authHeader(init).includes('expired-access')) return new Response('{}', { status: 401 });
        return new Response(JSON.stringify({ ...operationalBody, overallStatus: 'healthy' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    const aborted = fetchOperationalDashboard(true);
    const current = fetchOperationalDashboard(true);
    await current;
    const staleResult = await aborted;
    expect(staleResult).toBeNull();
    expect(getCachedOperationalDashboard().data?.overallStatus).toBe('healthy');
  });

  it('A11: abort while retry response is pending', async () => {
    const controller = new AbortController();
    let releaseRetry!: () => void;
    const retryGate = new Promise<void>((resolve) => {
      releaseRetry = resolve;
    });
    stubFetch(async (url, init) => {
      if (url.includes('/auth/refresh')) {
        return new Response(
          JSON.stringify({
            accessToken: 'new-access',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) {
        if (authHeader(init).includes('expired-access')) return new Response('{}', { status: 401 });
        await retryGate;
        return new Response(JSON.stringify(operationalBody), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });

    const pending = api.admin.dashboardOperational({ signal: controller.signal });
    await vi.waitFor(() => expect(getToken()).toBe('new-access'));
    controller.abort('retry-response-pending');
    releaseRetry();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('A12: aborted retry 401 cannot clear session', async () => {
    const controller = new AbortController();
    stubFetch(async (url, init) => {
      if (url.includes('/auth/refresh')) {
        return new Response(
          JSON.stringify({
            accessToken: 'new-access',
            refreshToken: 'refresh-token-1',
            user: masterAdmin,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes(operationalPath)) {
        if (authHeader(init).includes('expired-access')) return new Response('{}', { status: 401 });
        if (authHeader(init).includes('new-access')) {
          controller.abort('before-retry-401');
          return new Response('{}', { status: 401 });
        }
      }
      return new Response('{}', { status: 404 });
    });

    await expect(api.admin.dashboardOperational({ signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(getToken()).toBe('new-access');
  });

  it('A13: aborted 403 cannot emit step-up event', async () => {
    const controller = new AbortController();
    const events: Event[] = [];
    window.addEventListener('synqdrive:step-up-required', (e) => events.push(e));
    stubFetch(async () => {
      await new Promise((r) => setTimeout(r, 5));
      return new Response(
        JSON.stringify({ code: 'STEP_UP_REQUIRED', action: 'admin' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const pending = requestResult('/admin/test-step-up', { signal: controller.signal });
    controller.abort('before-403-parse');
    await pending;
    expect(events).toHaveLength(0);
  });

  it('A10: non-aborted canonical authentication failure still clears session', async () => {
    stubFetch(async (url) => {
      if (url.includes('/auth/refresh')) return new Response('{}', { status: 401 });
      if (url.includes(operationalPath)) return new Response('{}', { status: 401 });
      return new Response('{}', { status: 404 });
    });

    await expect(api.admin.dashboardOperational()).rejects.toThrow('Session expired');
    expect(getToken()).toBeNull();
  });
});