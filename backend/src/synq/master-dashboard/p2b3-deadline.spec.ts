import {
  MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT,
  validateMasterDashboardP2b3Budgets,
  type MasterDashboardP2b3Budget,
} from './p2b3-deadline-budget.config';
import {
  createComposerDeadline,
  OperationalDependencyDeadlineError,
  withCallerDeadline,
} from './p2b3-deadline';
import { DashboardDependencyAdmission } from './p2b3-dependency-admission';
import {
  __advanceMonotonicClockForTests,
  __freezeMonotonicClockForTests,
  __resetMonotonicClockForTests,
} from './p2b3-monotonic-clock';

describe('P2B3 deadline budgets (TIME22)', () => {
  it('TIME22 accepts owner-approved OD-P2B-04 defaults', () => {
    expect(validateMasterDashboardP2b3Budgets(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT)).toEqual({ ok: true });
    expect(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT).toMatchObject({
      DEPENDENCY_TIMEOUT_MS: 5000,
      PLATFORM_HEALTH_TIMEOUT_MS: 8000,
      DASHBOARD_COMPOSER_TIMEOUT_MS: 12000,
      FRONTEND_REQUEST_TIMEOUT_MS: 15000,
      OPERATIONAL_REFRESH_MS: 60000,
    });
  });

  it('rejects invalid nested ordering', () => {
    expect(
      validateMasterDashboardP2b3Budgets({
        ...MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT,
        DASHBOARD_COMPOSER_TIMEOUT_MS: 4000,
      } as MasterDashboardP2b3Budget),
    ).toEqual({ ok: false, reason: 'dependency_exceeds_composer' });
  });
});

describe('P2B3 caller deadline helper', () => {
  afterEach(() => {
    jest.useRealTimers();
    __resetMonotonicClockForTests();
  });

  it('TIME07 child budget cannot exceed remaining composer budget (monotonic)', () => {
    __resetMonotonicClockForTests();
    __freezeMonotonicClockForTests(0);
    const composer = createComposerDeadline(100);
    __advanceMonotonicClockForTests(40);
    expect(composer.childBudgetMs(80)).toBe(60);
    expect(composer.childBudgetMs(30)).toBe(30);
  });

  it('ADV11 wall-clock changes do not expand monotonic child budgets', () => {
    __freezeMonotonicClockForTests(0);
    const composer = createComposerDeadline(100);
    expect(composer.remainingMs()).toBe(100);
    __advanceMonotonicClockForTests(10);
    expect(composer.remainingMs()).toBe(90);
    expect(composer.childBudgetMs(80)).toBe(80);
  });

  it('TIME05 rejects hung dependency before caller budget expires', async () => {
    await expect(
      withCallerDeadline('stuck', 40, () => new Promise(() => {})),
    ).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
  }, 10_000);

  it('TIME16 late rejection does not surface as unhandled', async () => {
    const gate = new DashboardDependencyAdmission(1);
    let resolveLate: (value: string) => void = () => {};
    const work = new Promise<string>((resolve) => {
      resolveLate = resolve;
    });
    const late = withCallerDeadline('late', 30, () => work, { admission: gate });
    await expect(late).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
    expect(gate.getInFlight('late')).toBe(1);
    setTimeout(() => resolveLate('done'), 10);
    await new Promise((r) => setTimeout(r, 50));
    expect(gate.getInFlight('late')).toBe(0);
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

  it('ADV08 async work rejection releases admission slot', async () => {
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

  it('TIME18 clears timer on fast success', async () => {
    const clearSpy = jest.spyOn(global, 'clearTimeout');
    const result = await withCallerDeadline('fast', 500, async () => 'ok');
    expect(result).toBe('ok');
    expect(clearSpy).toHaveBeenCalled();
    clearSpy.mockRestore();
  });
});