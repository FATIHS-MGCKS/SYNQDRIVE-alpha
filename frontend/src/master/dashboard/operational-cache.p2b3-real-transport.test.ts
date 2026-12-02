// @vitest-environment happy-dom
/**
 * P2B.3 frontend deadline evidence on the real transport stack:
 * operational-cache → lib/api → auth-api-transport (401 recovery, coalesced refresh) → global fetch.
 * Only `fetch` is stubbed; `lib/api` is not mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getToken, setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import { api } from '../../lib/api';
import {
  OPERATIONAL_REQUEST_DEADLINE_I18N_KEY,
  OPERATIONAL_REQUEST_DEADLINE_REASON,
  __getOperationalRequestGenerationForTests,
  __hasOperationalInflightForTests,
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  __setOperationalRequestDeadlineForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';

const DEADLINE_MS = 200;
/** Caller deadline is enforced by a ≤32 ms monotonic tick plus scheduler jitter. */
const DEADLINE_SLACK_MS = 120;
/** Intentional cancellation must settle well before the deadline would have fired. */
const PROMPT_MS = 60;

const operationalPath = '/api/v1/admin/dashboard/operational';

const adminA: AuthUser = {
  id: 'p2b3-rt-a',
  email: 'a@p2b3-rt.test',
  name: 'A',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};
const adminB: AuthUser = { ...adminA, id: 'p2b3-rt-b', email: 'b@p2b3-rt.test', name: 'B' };

function body(overallStatus: 'healthy' | 'warning' | 'critical') {
  return { ...productionOperationalDashboardFixture(), overallStatus };
}

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}

function deferred<T = void>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function authHeader(init?: RequestInit): string {
  const headers = init?.headers as Record<string, string> | undefined;
  return headers?.Authorization ?? headers?.authorization ?? '';
}

interface OperationalCall {
  auth: string;
  signal: AbortSignal | undefined;
}

function stubFetch(handler: (url: string, init: RequestInit | undefined) => Promise<Response> | Response) {
  const fetchMock = vi.fn(async (input: RequestInfo, init?: RequestInit) => handler(String(input), init));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Transport that never settles and never listens to its AbortSignal. */
function abortIgnoringHang(): Promise<Response> {
  return new Promise<Response>(() => {});
}

async function settlesWithin<T>(p: Promise<T>, ms: number): Promise<{ settled: boolean; value?: T }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const result = await Promise.race([
    p.then((value) => ({ settled: true as const, value })),
    new Promise<{ settled: false }>((r) => {
      timer = setTimeout(() => r({ settled: false }), ms);
    }),
  ]);
  if (timer) clearTimeout(timer);
  return result;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('P2B.3 operational deadline on the real api/auth transport', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    __resetOperationalDashboardForTests();
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession();
    setAuth('access-a', adminA, 'refresh-a');
    __setOperationalRequestDeadlineForTests(DEADLINE_MS);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    __setOperationalRequestDeadlineForTests(null);
    __resetOperationalDashboardForTests();
  });

  it('TIME12 frontend deadline aborts the operational transport signal with the deadline reason', async () => {
    const calls: OperationalCall[] = [];
    stubFetch((url, init) => {
      if (url.includes(operationalPath)) {
        calls.push({ auth: authHeader(init), signal: init?.signal ?? undefined });
        return new Promise<Response>((_res, rej) => {
          init?.signal?.addEventListener('abort', () => rej(new DOMException('Aborted', 'AbortError')));
        });
      }
      return new Response('{}', { status: 404 });
    });

    const started = performance.now();
    const result = await fetchOperationalDashboard(true);
    const elapsed = performance.now() - started;

    expect(calls).toHaveLength(1);
    const signal = calls[0].signal;
    expect(signal).toBeDefined();
    expect(signal?.aborted).toBe(true);
    expect((signal as AbortSignal & { reason?: unknown }).reason).toBe(OPERATIONAL_REQUEST_DEADLINE_REASON);
    expect(elapsed).toBeGreaterThanOrEqual(DEADLINE_MS - 5);
    expect(elapsed).toBeLessThan(DEADLINE_MS + DEADLINE_SLACK_MS);
    expect(result).toBeNull();
    expect(getOperationalDashboardSnapshot().fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
    expect(__hasOperationalInflightForTests()).toBe(false);
  });

  it('TIME19 / ADV06 hanging shared auth refresh: caller settles at deadline, no dashboard retry, refresh stays usable for other consumers', async () => {
    const saw401 = deferred();
    const refreshEntered = deferred();
    const releaseRefresh = deferred();
    let refreshCalls = 0;
    let refreshSettled = false;
    const operationalCalls: OperationalCall[] = [];
    stubFetch(async (url, init) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        refreshEntered.resolve();
        await releaseRefresh.promise;
        refreshSettled = true;
        return json({ accessToken: 'access-a2', refreshToken: 'refresh-a', user: adminA });
      }
      if (url.includes(operationalPath)) {
        operationalCalls.push({ auth: authHeader(init), signal: init?.signal ?? undefined });
        if (authHeader(init).includes('access-a2')) return json(body('warning'));
        saw401.resolve();
        return new Response('{}', { status: 401 });
      }
      return new Response('{}', { status: 404 });
    });

    const started = performance.now();
    const dashboard = fetchOperationalDashboard(true);

    await saw401.promise;
    await refreshEntered.promise;
    expect(refreshCalls).toBe(1);
    expect(refreshSettled).toBe(false);
    const dashboardSignal = operationalCalls[0].signal;
    expect(dashboardSignal?.aborted).toBe(false);

    const result = await dashboard;
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(DEADLINE_MS + DEADLINE_SLACK_MS);
    expect(elapsed).toBeGreaterThanOrEqual(DEADLINE_MS - 5);
    expect(result).toBeNull();
    expect(refreshSettled).toBe(false);
    expect(dashboardSignal?.aborted).toBe(true);
    expect(getOperationalDashboardSnapshot().fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);

    // Another consumer joins the same pending refresh (coalesced — no second refresh request).
    const otherConsumer = api.admin.dashboardOperational();
    await vi.waitFor(() => expect(operationalCalls.length).toBe(2));
    expect(refreshCalls).toBe(1);

    const revisionBeforeRelease = getOperationalDashboardSnapshot().revision;
    releaseRefresh.resolve();
    await expect(otherConsumer).resolves.toMatchObject({ overallStatus: 'warning' });
    await sleep(30);

    expect(refreshCalls).toBe(1);
    expect(getToken()).toBe('access-a2');
    const dashboardRequests = operationalCalls.filter((c) => c.signal === dashboardSignal);
    expect(dashboardRequests).toHaveLength(1);
    expect(dashboardRequests[0].auth).toContain('access-a');
    expect(dashboardRequests[0].auth).not.toContain('access-a2');
    // The cancelled dashboard dispatch did not retry nor commit after the refresh released.
    expect(getOperationalDashboardSnapshot().revision).toBe(revisionBeforeRelease);
    expect(getOperationalDashboardSnapshot().data).toBeNull();
  });

  it('ADV05 transport that ignores AbortSignal: caller still settles at the deadline', async () => {
    let signalSeen: AbortSignal | undefined;
    stubFetch((url, init) => {
      if (url.includes(operationalPath)) {
        signalSeen = init?.signal ?? undefined;
        return abortIgnoringHang();
      }
      return new Response('{}', { status: 404 });
    });
    const started = performance.now();
    const result = await fetchOperationalDashboard(true);
    const elapsed = performance.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(DEADLINE_MS - 5);
    expect(elapsed).toBeLessThan(DEADLINE_MS + DEADLINE_SLACK_MS);
    expect(result).toBeNull();
    expect(signalSeen?.aborted).toBe(true);
    expect(getOperationalDashboardSnapshot().fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
    expect(__hasOperationalInflightForTests()).toBe(false);
  });

  it('TIME14 intentional supersession with an abort-ignoring transport settles promptly and is not classified as timeout', async () => {
    let call = 0;
    stubFetch((url) => {
      if (url.includes(operationalPath)) {
        call += 1;
        return call === 1 ? abortIgnoringHang() : json(body('warning'));
      }
      return new Response('{}', { status: 404 });
    });
    const first = fetchOperationalDashboard(true);
    await vi.waitFor(() => expect(call).toBe(1));
    const second = fetchOperationalDashboard(true);

    const firstOutcome = await settlesWithin(first, PROMPT_MS);
    expect(firstOutcome.settled).toBe(true);
    expect(firstOutcome.value).toBeNull();
    await expect(second).resolves.toMatchObject({ overallStatus: 'warning' });

    await sleep(DEADLINE_MS + DEADLINE_SLACK_MS);
    const snap = getOperationalDashboardSnapshot();
    expect(snap.fetchError).toBeNull();
    expect(snap.data?.overallStatus).toBe('warning');
  });

  it('TIME14 intentional logout with an abort-ignoring transport settles promptly, not as timeout', async () => {
    stubFetch((url) => (url.includes(operationalPath) ? abortIgnoringHang() : new Response('{}', { status: 404 })));
    const pending = fetchOperationalDashboard(true);
    await sleep(10);
    clearAuthSession(false);
    const outcome = await settlesWithin(pending, PROMPT_MS);
    expect(outcome.settled).toBe(true);
    expect(outcome.value).toBeNull();
    await sleep(DEADLINE_MS + DEADLINE_SLACK_MS);
    const snap = getOperationalDashboardSnapshot();
    expect(snap.fetchError).toBeNull();
    expect(snap.data).toBeNull();
    expect(snap.identityKey).toBeNull();
  });

  it('ADV07 late successful transport response after the deadline cannot modify the settled snapshot', async () => {
    const late = deferred<Response>();
    stubFetch((url) => (url.includes(operationalPath) ? late.promise : new Response('{}', { status: 404 })));
    const result = await fetchOperationalDashboard(true);
    expect(result).toBeNull();
    const settled = getOperationalDashboardSnapshot();
    expect(settled.fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);

    late.resolve(json(body('healthy')));
    await sleep(30);
    const after = getOperationalDashboardSnapshot();
    expect(after.revision).toBe(settled.revision);
    expect(after.data).toBeNull();
    expect(after.fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
  });

  it('ADV08 late transport rejection after the deadline is contained and does not overwrite the deadline error', async () => {
    const unhandled: unknown[] = [];
    const onWindow = (e: PromiseRejectionEvent) => unhandled.push(e.reason);
    const onProcess = (reason: unknown) => unhandled.push(reason);
    window.addEventListener('unhandledrejection', onWindow);
    process.on('unhandledRejection', onProcess);
    try {
      const late = deferred<Response>();
      stubFetch((url) => (url.includes(operationalPath) ? late.promise : new Response('{}', { status: 404 })));
      await fetchOperationalDashboard(true);
      const settled = getOperationalDashboardSnapshot();
      late.reject(new TypeError('network down after deadline'));
      await sleep(30);
      const after = getOperationalDashboardSnapshot();
      expect(unhandled).toEqual([]);
      expect(after.fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
      expect(after.revision).toBe(settled.revision);
    } finally {
      window.removeEventListener('unhandledrejection', onWindow);
      process.off('unhandledRejection', onProcess);
    }
  });

  it('ADV09 / TIME20 logout then account switch during the deadline race: no stale commit, no timeout attribution, new identity isolated', async () => {
    __setOperationalDashboardForTests(body('critical'), Date.now(), buildOperationalDashboardIdentity(adminA));
    const lateA = deferred<Response>();
    stubFetch((url, init) => {
      if (!url.includes(operationalPath)) return new Response('{}', { status: 404 });
      if (authHeader(init).includes('access-b')) return json(body('warning'));
      return lateA.promise;
    });

    const pendingA = fetchOperationalDashboard(true);
    await sleep(DEADLINE_MS - 60);
    clearAuthSession(false);
    const settledA = await settlesWithin(pendingA, PROMPT_MS);
    expect(settledA.settled).toBe(true);
    expect(settledA.value).toBeNull();

    beginAuthenticatedSession();
    setAuth('access-b', adminB, 'refresh-b');
    lateA.resolve(json(body('healthy')));
    await sleep(DEADLINE_MS);

    const beforeFetchB = getOperationalDashboardSnapshot();
    expect(beforeFetchB.data).toBeNull();
    expect(beforeFetchB.fetchError).toBeNull();
    expect(beforeFetchB.identityKey).not.toContain(adminA.id);

    const resultB = await fetchOperationalDashboard(true);
    expect(resultB?.overallStatus).toBe('warning');
    const snapB = getOperationalDashboardSnapshot();
    expect(snapB.identityKey).toContain(adminB.id);
    expect(snapB.data?.overallStatus).toBe('warning');
    expect(snapB.data?.lastKnownCritical ?? null).toEqual(body('warning').lastKnownCritical ?? null);
  });

  it('ADV10 concurrent forced refresh: older late response cannot mutate the newer lifecycle state', async () => {
    const olderResponse = deferred<Response>();
    let call = 0;
    stubFetch((url) => {
      if (!url.includes(operationalPath)) return new Response('{}', { status: 404 });
      call += 1;
      return call === 1 ? olderResponse.promise : json(body('warning'));
    });

    const older = fetchOperationalDashboard(true);
    await vi.waitFor(() => expect(call).toBe(1));
    const newer = fetchOperationalDashboard(true);
    await expect(newer).resolves.toMatchObject({ overallStatus: 'warning' });
    const afterNewer = getOperationalDashboardSnapshot();
    const generationAfterNewer = __getOperationalRequestGenerationForTests();

    olderResponse.resolve(json(body('critical')));
    const olderOutcome = await settlesWithin(older, PROMPT_MS);
    expect(olderOutcome.settled).toBe(true);
    expect(olderOutcome.value).toBeNull();
    await sleep(DEADLINE_MS + DEADLINE_SLACK_MS);

    const finalSnap = getOperationalDashboardSnapshot();
    expect(finalSnap.revision).toBe(afterNewer.revision);
    expect(finalSnap.data?.overallStatus).toBe('warning');
    expect(finalSnap.fetchError).toBeNull();
    expect(__getOperationalRequestGenerationForTests()).toBe(generationAfterNewer);
  });

  it('ADV11 wall-clock jumps cannot extend or shorten the frontend deadline', async () => {
    stubFetch((url) => (url.includes(operationalPath) ? abortIgnoringHang() : new Response('{}', { status: 404 })));
    const realNow = Date.now.bind(Date);

    const backward = vi.spyOn(Date, 'now').mockImplementation(() => realNow() - 3_600_000);
    let started = performance.now();
    await fetchOperationalDashboard(true);
    let elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(DEADLINE_MS + DEADLINE_SLACK_MS);
    expect(elapsed).toBeGreaterThanOrEqual(DEADLINE_MS - 5);
    backward.mockRestore();

    __resetOperationalDashboardForTests();
    setAuth('access-a', adminA, 'refresh-a');
    __setOperationalRequestDeadlineForTests(DEADLINE_MS);
    stubFetch((url) => (url.includes(operationalPath) ? abortIgnoringHang() : new Response('{}', { status: 404 })));
    const forward = vi.spyOn(Date, 'now').mockImplementation(() => realNow() + 3_600_000);
    started = performance.now();
    await fetchOperationalDashboard(true);
    elapsed = performance.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(DEADLINE_MS - 5);
    expect(elapsed).toBeLessThan(DEADLINE_MS + DEADLINE_SLACK_MS);
    forward.mockRestore();
    expect(getOperationalDashboardSnapshot().fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
  });

  it('TIME18 / ADV12 every settlement path leaves no pending dispatch timers, no inflight and no net transport-signal listeners', async () => {
    const pendingTimers = new Set<unknown>();
    const realSetTimeout = globalThis.setTimeout;
    const realClearTimeout = globalThis.clearTimeout;
    const listenerBalance = new Map<EventTarget, number>();
    const realAdd = EventTarget.prototype.addEventListener;
    const realRemove = EventTarget.prototype.removeEventListener;
    const transportSignals = new Set<AbortSignal>();

    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: (...a: unknown[]) => void, ms?: number, ...args: unknown[]) => {
      const id = realSetTimeout(() => {
        pendingTimers.delete(id);
        fn(...args);
      }, ms);
      pendingTimers.add(id);
      return id;
    }) as typeof setTimeout);
    vi.spyOn(globalThis, 'clearTimeout').mockImplementation(((id: ReturnType<typeof setTimeout>) => {
      pendingTimers.delete(id);
      realClearTimeout(id);
    }) as typeof clearTimeout);
    vi.spyOn(EventTarget.prototype, 'addEventListener').mockImplementation(function (
      this: EventTarget,
      ...args: Parameters<EventTarget['addEventListener']>
    ) {
      if (transportSignals.has(this as AbortSignal)) {
        listenerBalance.set(this, (listenerBalance.get(this) ?? 0) + 1);
      }
      return realAdd.apply(this, args);
    });
    vi.spyOn(EventTarget.prototype, 'removeEventListener').mockImplementation(function (
      this: EventTarget,
      ...args: Parameters<EventTarget['removeEventListener']>
    ) {
      if (transportSignals.has(this as AbortSignal)) {
        listenerBalance.set(this, (listenerBalance.get(this) ?? 0) - 1);
      }
      return realRemove.apply(this, args);
    });

    let mode: 'success' | 'hang' = 'success';
    stubFetch((url, init) => {
      if (!url.includes(operationalPath)) return new Response('{}', { status: 404 });
      if (init?.signal) transportSignals.add(init.signal);
      return mode === 'success' ? json(body('warning')) : abortIgnoringHang();
    });

    const assertClean = () => {
      expect(__hasOperationalInflightForTests()).toBe(false);
      expect([...pendingTimers]).toEqual([]);
      for (const [, balance] of listenerBalance) expect(balance).toBeLessThanOrEqual(0);
    };

    await fetchOperationalDashboard(true);
    assertClean();

    mode = 'hang';
    await fetchOperationalDashboard(true);
    assertClean();

    const superseded = fetchOperationalDashboard(true);
    await sleep(5);
    mode = 'success';
    await fetchOperationalDashboard(true);
    await superseded;
    assertClean();

    mode = 'hang';
    const loggedOut = fetchOperationalDashboard(true);
    await sleep(5);
    clearAuthSession(false);
    await loggedOut;
    assertClean();
  });

  it('TIME23 no automatic retry after the frontend deadline', async () => {
    let operationalCalls = 0;
    stubFetch((url) => {
      if (!url.includes(operationalPath)) return new Response('{}', { status: 404 });
      operationalCalls += 1;
      return abortIgnoringHang();
    });
    await fetchOperationalDashboard(true);
    const generation = __getOperationalRequestGenerationForTests();
    await sleep(DEADLINE_MS * 3);
    expect(operationalCalls).toBe(1);
    expect(__getOperationalRequestGenerationForTests()).toBe(generation);
    expect(__hasOperationalInflightForTests()).toBe(false);
  });
});
