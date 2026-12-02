import {
  MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT,
  parsePositiveMsEnv,
  validateMasterDashboardP2b3Budgets,
  type MasterDashboardP2b3Budget,
} from './p2b3-deadline-budget.config';
import {
  composerFinalizationReserveMs,
  createComposerDeadline,
  OperationalDependencyDeadlineError,
  withCallerDeadline,
  withCallerDeadlineAndSignal,
  withComposerCallerDeadline,
} from './p2b3-deadline';
import { DashboardDependencyAdmission } from './p2b3-dependency-admission';
import {
  __advanceMonotonicClockForTests,
  __freezeMonotonicClockForTests,
  __resetMonotonicClockForTests,
} from './p2b3-monotonic-clock';

describe('P2B3 deadline budgets (TIME22)', () => {
  it('TIME22 validates owner-approved defaults and rejects invalid values', () => {
    expect(validateMasterDashboardP2b3Budgets(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT)).toEqual({ ok: true });
    expect(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT).toMatchObject({
      DEPENDENCY_TIMEOUT_MS: 5000,
      PLATFORM_HEALTH_TIMEOUT_MS: 8000,
      DASHBOARD_COMPOSER_TIMEOUT_MS: 12000,
      FRONTEND_REQUEST_TIMEOUT_MS: 15000,
      OPERATIONAL_REFRESH_MS: 60000,
    });
    const base = MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT as MasterDashboardP2b3Budget;
    expect(validateMasterDashboardP2b3Budgets({ ...base, DEPENDENCY_TIMEOUT_MS: 0 })).toEqual({
      ok: false,
      reason: 'DEPENDENCY_TIMEOUT_MS_non_positive',
    });
    expect(validateMasterDashboardP2b3Budgets({ ...base, OPERATIONAL_REFRESH_MS: Number.NaN })).toEqual({
      ok: false,
      reason: 'OPERATIONAL_REFRESH_MS_non_positive',
    });
    expect(validateMasterDashboardP2b3Budgets({ ...base, DASHBOARD_COMPOSER_TIMEOUT_MS: 4000 })).toEqual({
      ok: false,
      reason: 'dependency_exceeds_composer',
    });
    expect(validateMasterDashboardP2b3Budgets({ ...base, PLATFORM_HEALTH_TIMEOUT_MS: 13000 })).toEqual({
      ok: false,
      reason: 'platform_health_exceeds_composer',
    });
    expect(validateMasterDashboardP2b3Budgets({ ...base, FRONTEND_REQUEST_TIMEOUT_MS: 11000 })).toEqual({
      ok: false,
      reason: 'composer_exceeds_frontend',
    });
    expect(() => parsePositiveMsEnv('12s', 1, 'X')).toThrow('malformed positive integer');
    expect(() => parsePositiveMsEnv('-5', 1, 'X')).toThrow('malformed positive integer');
    expect(() => parsePositiveMsEnv('0', 1, 'X')).toThrow('out-of-range');
    expect(parsePositiveMsEnv(undefined, 77, 'X')).toBe(77);
  });
});

describe('P2B3 caller deadline helper', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    __resetMonotonicClockForTests();
  });

  it('TIME07 child budget cannot exceed remaining composer budget (monotonic)', () => {
    __resetMonotonicClockForTests();
    __freezeMonotonicClockForTests(0);
    const composer = createComposerDeadline(100);
    const reserve = composerFinalizationReserveMs(100);
    expect(reserve).toBeGreaterThan(0);
    __advanceMonotonicClockForTests(40);
    expect(composer.remainingMs()).toBe(60);
    expect(composer.childBudgetMs(80)).toBe(60 - reserve);
    expect(composer.childBudgetMs(80)).toBeLessThan(composer.remainingMs());
    expect(composer.childBudgetMs(30)).toBe(30);
    __advanceMonotonicClockForTests(60);
    expect(composer.childBudgetMs(30)).toBe(0);
  });

  it('monotonic remaining budget decreases only with the monotonic clock', () => {
    __freezeMonotonicClockForTests(0);
    const composer = createComposerDeadline(100);
    expect(composer.remainingMs()).toBe(100);
    __advanceMonotonicClockForTests(10);
    expect(composer.remainingMs()).toBe(90);
    expect(composer.childBudgetMs(80)).toBe(80);
  });

  it('ADV11 wall-clock changes cannot extend child or composer deadlines', async () => {
    const realNow = Date.now.bind(Date);
    let wallOffsetMs = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => realNow() + wallOffsetMs);

    const composer = createComposerDeadline(120);
    const childBefore = composer.childBudgetMs(1_000);
    wallOffsetMs = -3_600_000;
    expect(composer.childBudgetMs(1_000)).toBeLessThanOrEqual(childBefore);
    wallOffsetMs = +3_600_000;
    expect(composer.childBudgetMs(1_000)).toBeLessThanOrEqual(childBefore);
    expect(composer.childBudgetMs(1_000)).toBeGreaterThan(0);

    wallOffsetMs = 0;
    const started = performance.now();
    const child = withCallerDeadline('wallclock-child', 1_000, () => new Promise(() => {}), {
      composer,
      admission: new DashboardDependencyAdmission(1),
    });
    const outer = withComposerCallerDeadline('wallclock-composer', 1_000, () => new Promise(() => {}), {
      composer,
    });
    wallOffsetMs = -3_600_000;
    await expect(child).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
    const childElapsed = performance.now() - started;
    await expect(outer).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
    const outerElapsed = performance.now() - started;

    expect(childElapsed).toBeLessThan(120 + 60);
    expect(outerElapsed).toBeLessThan(120 + 60);
    expect(outerElapsed).toBeGreaterThanOrEqual(childElapsed);
  }, 10_000);

  it('hung dependency is rejected at its caller budget', async () => {
    await expect(
      withCallerDeadline('stuck', 40, () => new Promise(() => {})),
    ).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
  }, 10_000);

  it('TIME16 late rejection after caller deadline causes no unhandled rejection', async () => {
    const gate = new DashboardDependencyAdmission(1);
    let rejectLate: (err: Error) => void = () => {};
    const work = new Promise<string>((_resolve, reject) => {
      rejectLate = reject;
    });
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      const late = withCallerDeadline('late', 30, () => work, { admission: gate });
      await expect(late).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
      expect(gate.getInFlight('late')).toBe(1);
      rejectLate(new Error('late-failure'));
      await new Promise((r) => setTimeout(r, 30));
      expect(unhandled).toEqual([]);
      expect(gate.getInFlight('late')).toBe(0);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  }, 10_000);

  it('sync work failure releases admission slot (FIX01 execution safety)', async () => {
    const gate = new DashboardDependencyAdmission(1);
    await expect(
      withCallerDeadline(
        'billing',
        500,
        () => {
          throw new Error('sync-break');
        },
        { admission: gate },
      ),
    ).rejects.toThrow('sync-break');
    expect(gate.getInFlight('billing')).toBe(0);
  });

  it('async work rejection inside the budget releases admission slot', async () => {
    const gate = new DashboardDependencyAdmission(1);
    await expect(
      withCallerDeadline(
        'billing',
        500,
        async () => {
          throw new Error('async-break');
        },
        { admission: gate },
      ),
    ).rejects.toThrow('async-break');
    expect(gate.getInFlight('billing')).toBe(0);
  });

  it('hung work eventual completion releases admission slot', async () => {
    const gate = new DashboardDependencyAdmission(1);
    let resolveWork: (v: string) => void = () => {};
    const work = new Promise<string>((resolve) => {
      resolveWork = resolve;
    });
    const racing = withCallerDeadline('billing', 25, () => work, { admission: gate });
    await expect(racing).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
    expect(gate.getInFlight('billing')).toBe(1);
    resolveWork('done');
    await work;
    await new Promise((r) => setTimeout(r, 5));
    expect(gate.getInFlight('billing')).toBe(0);
  }, 10_000);

  it('TIME18 caller timers are cleared and downstream abort signals torn down on every settlement path', async () => {
    const setSpy = jest.spyOn(global, 'setTimeout');
    const clearSpy = jest.spyOn(global, 'clearTimeout');
    const gate = new DashboardDependencyAdmission(3);

    const outcomes = [
      withCallerDeadline('fast-success', 500, async () => 'ok', { admission: gate }),
      withCallerDeadline(
        'fast-failure',
        500,
        async () => {
          throw new Error('x');
        },
        { admission: gate },
      ).catch(() => 'failed'),
      withCallerDeadline('timeout', 20, () => new Promise(() => {}), { admission: gate }).catch(() => 'timeout'),
    ];
    expect(await Promise.all(outcomes)).toEqual(['ok', 'failed', 'timeout']);

    const callerTimers = setSpy.mock.results
      .map((r) => r.value as NodeJS.Timeout)
      .filter((_t, i) => [500, 20].includes(setSpy.mock.calls[i]?.[1] as number));
    expect(callerTimers).toHaveLength(3);
    const cleared = new Set(clearSpy.mock.calls.map((c) => c[0]));
    for (const timer of callerTimers) {
      expect(cleared.has(timer)).toBe(true);
    }

    const signals: AbortSignal[] = [];
    const listener = jest.fn();
    await withCallerDeadlineAndSignal(
      'signal-success',
      500,
      async (signal) => {
        signal.addEventListener('abort', listener, { once: true });
        signals.push(signal);
        return 'ok';
      },
      { admission: gate },
    );
    await withCallerDeadlineAndSignal(
      'signal-timeout',
      20,
      (signal) => {
        signal.addEventListener('abort', listener, { once: true });
        signals.push(signal);
        return new Promise(() => {});
      },
      { admission: gate },
    ).catch(() => undefined);
    expect(signals.every((s) => s.aborted)).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
  }, 10_000);
});
