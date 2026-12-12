import {
  MASTER_DASHBOARD_OPERATIONAL_CLIENT_REFRESH_MS,
  MASTER_DASHBOARD_P3_POLL_ACCEPTANCE_ID,
  MASTER_DASHBOARD_P3_POLL_PROVIDER_NON_GOALS,
  shouldSkipMasterDashboardBackgroundPoll,
} from '../../../synq/master-dashboard/master-dashboard-polling-budget';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../../synq/master-dashboard/p2b3-deadline-budget.config';

describe('P3-PR6 — polling budget (P3-POLL-01)', () => {
  it('acceptance id and refresh interval match OD-P2C-04 / P2B.3 default', () => {
    expect(MASTER_DASHBOARD_P3_POLL_ACCEPTANCE_ID).toBe('P3-POLL-01');
    expect(MASTER_DASHBOARD_OPERATIONAL_CLIENT_REFRESH_MS).toBe(60_000);
    expect(MASTER_DASHBOARD_OPERATIONAL_CLIENT_REFRESH_MS).toBe(
      MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.OPERATIONAL_REFRESH_MS,
    );
  });

  it('documents provider cadence non-goals (OD-MD-P3-POLL-BUDGET)', () => {
    expect(MASTER_DASHBOARD_P3_POLL_PROVIDER_NON_GOALS).toEqual(
      expect.arrayContaining(['dimo_polling', 'high_mobility_polling', 'trip_detection']),
    );
    expect(MASTER_DASHBOARD_P3_POLL_PROVIDER_NON_GOALS.length).toBeGreaterThanOrEqual(5);
  });

  it('skips background poll when client cache is still within refresh budget', () => {
    const now = 1_000_000;
    const result = shouldSkipMasterDashboardBackgroundPoll({
      intent: 'background',
      cachedAtMs: now - 30_000,
      evaluationNowMs: now,
    });
    expect(result).toEqual({ skip: true, reason: 'cache_fresh_within_refresh_budget' });
  });

  it('allows background poll after refresh budget elapsed', () => {
    const now = 1_000_000;
    expect(
      shouldSkipMasterDashboardBackgroundPoll({
        intent: 'background',
        cachedAtMs: now - 60_000,
        evaluationNowMs: now,
      }),
    ).toEqual({ skip: false });
  });

  it('never skips manual or initial intents', () => {
    const now = 1_000_000;
    expect(
      shouldSkipMasterDashboardBackgroundPoll({
        intent: 'manual',
        cachedAtMs: now,
        evaluationNowMs: now + 1,
      }),
    ).toEqual({ skip: false });
    expect(
      shouldSkipMasterDashboardBackgroundPoll({
        intent: 'initial',
        cachedAtMs: now,
        evaluationNowMs: now + 1,
      }),
    ).toEqual({ skip: false });
  });

  it('defers background poll while document is hidden', () => {
    expect(
      shouldSkipMasterDashboardBackgroundPoll({
        intent: 'background',
        cachedAtMs: null,
        evaluationNowMs: Date.now(),
        documentHidden: true,
      }),
    ).toEqual({ skip: true, reason: 'document_hidden' });
  });
});