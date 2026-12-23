import {
  isInsideAtRiskWindow,
  resolveCollectionPosture,
  shouldApplyPauseCollection,
} from './discount-projection-financial-safety';
import { DiscountProjectionStatus } from './discount-projection-state';

describe('discount-projection-financial-safety (ACC-F004-FAILSAFE)', () => {
  it('pauses collection on permanent failure inside at-risk window', () => {
    const periodEnd = new Date(Date.now() + 2 * 60 * 60 * 1000);
    expect(isInsideAtRiskWindow({ currentPeriodEnd: periodEnd })).toBe(true);

    const posture = resolveCollectionPosture({
      projectionStatus: DiscountProjectionStatus.PROJECTED_FAILED_PERMANENT,
      failSafeBlockCharges: true,
      insideAtRiskWindow: true,
    });
    expect(shouldApplyPauseCollection(posture)).toBe(true);
  });

  it('defers retry for transient failure outside at-risk window', () => {
    const posture = resolveCollectionPosture({
      projectionStatus: DiscountProjectionStatus.PROJECTED_FAILED_TRANSIENT,
      failSafeBlockCharges: true,
      insideAtRiskWindow: false,
    });
    expect(posture).toBe('DEFER_RETRY');
    expect(shouldApplyPauseCollection(posture)).toBe(false);
  });
});