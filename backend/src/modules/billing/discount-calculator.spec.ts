import { DiscountKind } from './domain/billing-domain.types';
import type { ResolvedDiscount } from './domain/billing-resolver.types';
import { applyDiscounts } from './domain/discount-calculator';
import {
  DISCOUNT_REPLACEMENT_POLICY_RECORD_ID,
  DISCOUNT_STACKING_POLICY_ENFORCED_ENV,
  DiscountStackingPolicyErrorCode,
  isDiscountStackingPolicyEnforced,
  resolveDiscountsForStackingPolicy,
  validateDiscountStackingMutation,
} from './discount-calculator';

function subtotalDiscount(
  partial: Partial<ResolvedDiscount> & Pick<ResolvedDiscount, 'id' | 'kind'>,
): ResolvedDiscount {
  return {
    source: 'BILLING_DISCOUNT',
    applicationPhase: 'SUBTOTAL',
    percentBps: null,
    fixedAmountCents: null,
    currency: null,
    customUnitPriceCents: null,
    customMonthlyMinimumCents: null,
    subscriptionItemId: null,
    priceBookId: null,
    priceVersionId: null,
    reason: null,
    validFrom: new Date('2026-01-01'),
    validTo: null,
    sortOrder: 0,
    ...partial,
  };
}

describe('discount-calculator stacking policy (SUB-P2-PR-031)', () => {
  const env: NodeJS.ProcessEnv = { ...process.env };

  beforeEach(() => {
    delete env[DISCOUNT_STACKING_POLICY_ENFORCED_ENV];
  });

  it('defaults DISCOUNT_STACKING_POLICY_ENFORCED to off', () => {
    expect(isDiscountStackingPolicyEnforced(env)).toBe(false);
    env[DISCOUNT_STACKING_POLICY_ENFORCED_ENV] = 'true';
    expect(isDiscountStackingPolicyEnforced(env)).toBe(true);
  });

  describe('validateDiscountStackingMutation', () => {
    const existing = [
      { id: 'd-existing', status: 'ACTIVE', subscriptionItemId: null as string | null },
    ];

    it('rejects unapproved stack combination at command layer', () => {
      const result = validateDiscountStackingMutation({
        intent: { kind: 'ADD' },
        existingActive: existing,
        scope: { subscriptionItemId: null },
        env,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe(DiscountStackingPolicyErrorCode.STACKING_MUTATION_DENIED);
      }
    });

    it('allows first discount when none active in scope', () => {
      const result = validateDiscountStackingMutation({
        intent: { kind: 'ADD' },
        existingActive: [],
        scope: { subscriptionItemId: null },
        env,
      });
      expect(result).toEqual({ ok: true, invalidatedDiscountIds: [] });
    });

    it('replacement invalidates prior discount per policy record', () => {
      const result = validateDiscountStackingMutation({
        intent: {
          kind: 'REPLACE',
          replacesDiscountId: 'd-existing',
          policyRecordId: DISCOUNT_REPLACEMENT_POLICY_RECORD_ID,
        },
        existingActive: existing,
        scope: { subscriptionItemId: null },
        env,
      });
      expect(result).toEqual({ ok: true, invalidatedDiscountIds: ['d-existing'] });
    });
  });

  describe('resolveDiscountsForStackingPolicy', () => {
    const pair = [
      subtotalDiscount({ id: 'd1', kind: DiscountKind.PERCENTAGE, percentBps: 1000, sortOrder: 0 }),
      subtotalDiscount({
        id: 'd2',
        kind: DiscountKind.FIXED_AMOUNT,
        fixedAmountCents: 500,
        currency: 'EUR',
        sortOrder: 1,
      }),
    ];

    it('keeps legacy multi-discount math when flag off', () => {
      expect(resolveDiscountsForStackingPolicy(pair, env)).toHaveLength(2);
    });

    it('collapses unapproved stacks when flag on', () => {
      env[DISCOUNT_STACKING_POLICY_ENFORCED_ENV] = 'true';
      const resolved = resolveDiscountsForStackingPolicy(pair, env);
      expect(resolved).toHaveLength(1);
      expect(resolved[0].id).toBe('d1');
    });
  });

  it('applyDiscounts applies single discount when enforcement flag on and stack unapproved', () => {
    const prev = process.env[DISCOUNT_STACKING_POLICY_ENFORCED_ENV];
    process.env[DISCOUNT_STACKING_POLICY_ENFORCED_ENV] = 'true';
    try {
      const result = applyDiscounts({
        baseAmountCents: 10_000,
        currency: 'EUR',
        discounts: [
          subtotalDiscount({
            id: 'd1',
            kind: DiscountKind.PERCENTAGE,
            percentBps: 1000,
            sortOrder: 0,
          }),
          subtotalDiscount({
            id: 'd2',
            kind: DiscountKind.FIXED_AMOUNT,
            fixedAmountCents: 500,
            currency: 'EUR',
            sortOrder: 1,
          }),
        ],
      });
      expect(result.appliedDiscounts).toHaveLength(1);
      expect(result.amountAfterDiscountCents).toBe(9000);
    } finally {
      if (prev === undefined) {
        delete process.env[DISCOUNT_STACKING_POLICY_ENFORCED_ENV];
      } else {
        process.env[DISCOUNT_STACKING_POLICY_ENFORCED_ENV] = prev;
      }
    }
  });
});