import {
  MASTER_DASHBOARD_P2B3_BUDGET,
  validateMasterDashboardP2b3Budgets,
  type MasterDashboardP2b3Budget,
} from './p2b3-deadline-budget.config';
import {
  createComposerDeadline,
  OperationalDependencyDeadlineError,
  withCallerDeadline,
} from './p2b3-deadline';

describe('P2B3 deadline budgets (TIME22)', () => {
  it('accepts owner-approved OD-P2B-04 defaults', () => {
    expect(validateMasterDashboardP2b3Budgets(MASTER_DASHBOARD_P2B3_BUDGET)).toEqual({ ok: true });
    expect(MASTER_DASHBOARD_P2B3_BUDGET).toMatchObject({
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
        ...MASTER_DASHBOARD_P2B3_BUDGET,
        DASHBOARD_COMPOSER_TIMEOUT_MS: 4000,
      } as MasterDashboardP2b3Budget),
    ).toEqual({ ok: false, reason: 'dependency_exceeds_composer' });
  });
});

describe('P2B3 caller deadline helper', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('TIME07 child budget cannot exceed remaining composer budget', () => {
    jest.useFakeTimers({ advanceTimers: true });
    const composer = createComposerDeadline(100);
    jest.advanceTimersByTime(40);
    expect(composer.childBudgetMs(80)).toBe(60);
    expect(composer.childBudgetMs(30)).toBe(30);
  });

  it('TIME05/TIME06 rejects hung dependency before budget expires', async () => {
    await expect(
      withCallerDeadline('stuck', 40, () => new Promise(() => {})),
    ).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
  }, 10_000);

  it('TIME16 late rejection does not surface as unhandled', async () => {
    const late = withCallerDeadline('late', 30, () =>
      new Promise((_res, rej) => {
        setTimeout(() => rej(new Error('late fail')), 200);
      }),
    );
    await expect(late).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
    await new Promise((r) => setTimeout(r, 250));
  }, 10_000);

  it('TIME18 clears timer on fast success', async () => {
    const clearSpy = jest.spyOn(global, 'clearTimeout');
    const result = await withCallerDeadline('fast', 500, async () => 'ok');
    expect(result).toBe('ok');
    expect(clearSpy).toHaveBeenCalled();
    clearSpy.mockRestore();
  });
});