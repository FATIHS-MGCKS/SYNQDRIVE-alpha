import {
  BILLING_RECONCILIATION_BATCH_P95_TARGET_MS,
  BILLING_RECONCILIATION_DEFAULT_BATCH_SIZE,
  BILLING_RECONCILIATION_RATE_LIMIT_DELAY_MS,
  estimateBillingReconciliationRateLimitFloorMs,
} from './billing-reconciliation';

describe('billing reconciliation observability (STI-F027 scaffold)', () => {
  it('defines batch p95 target and rate-limit floor for ACC-F027-PERF-P95 scaffold', () => {
    expect(BILLING_RECONCILIATION_BATCH_P95_TARGET_MS).toBeGreaterThan(0);
    const floor = estimateBillingReconciliationRateLimitFloorMs(
      BILLING_RECONCILIATION_DEFAULT_BATCH_SIZE,
    );
    expect(floor).toBe(
      BILLING_RECONCILIATION_DEFAULT_BATCH_SIZE * BILLING_RECONCILIATION_RATE_LIMIT_DELAY_MS,
    );
    expect(BILLING_RECONCILIATION_BATCH_P95_TARGET_MS).toBeGreaterThan(
      BILLING_RECONCILIATION_RATE_LIMIT_DELAY_MS,
    );
  });
});