/**
 * SUB-P2-PR-031 — Discount stacking and replacement policy (fail-closed).
 * Canonical application math remains in `./domain/discount-calculator`.
 */
import type { ResolvedDiscount } from './domain/billing-resolver.types';

export const DISCOUNT_STACKING_POLICY_ENFORCED_ENV = 'DISCOUNT_STACKING_POLICY_ENFORCED' as const;

/** Owner-recorded replacement policy (OD-CBE-P2-003 / SUB-F-019). */
export const DISCOUNT_REPLACEMENT_POLICY_RECORD_ID = 'SINGLE_DISCOUNT_REPLACEMENT_V1' as const;

export const DiscountStackingPolicyErrorCode = {
  STACKING_MUTATION_DENIED: 'DISCOUNT_STACKING_MUTATION_DENIED',
  UNAPPROVED_STACK_COMBINATION: 'DISCOUNT_STACKING_UNAPPROVED',
  REPLACEMENT_TARGET_INVALID: 'DISCOUNT_REPLACEMENT_TARGET_INVALID',
  REPLACEMENT_TARGET_NOT_ACTIVE: 'DISCOUNT_REPLACEMENT_TARGET_NOT_ACTIVE',
  REPLACEMENT_SCOPE_MISMATCH: 'DISCOUNT_REPLACEMENT_SCOPE_MISMATCH',
} as const;

export type DiscountStackingPolicyErrorCode =
  (typeof DiscountStackingPolicyErrorCode)[keyof typeof DiscountStackingPolicyErrorCode];

export type ActiveDiscountSnapshot = {
  id: string;
  status: string;
  subscriptionItemId: string | null;
};

export type DiscountMutationIntent =
  | { kind: 'ADD' }
  | { kind: 'REPLACE'; replacesDiscountId: string; policyRecordId: typeof DISCOUNT_REPLACEMENT_POLICY_RECORD_ID };

export type DiscountStackingScope = {
  subscriptionItemId: string | null;
};

export function isDiscountStackingPolicyEnforced(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[DISCOUNT_STACKING_POLICY_ENFORCED_ENV] === 'true';
}

/**
 * Stacking mutations are fail-closed unless an approved policy path applies.
 * When the enforcement flag is off, unapproved stacking mutations are still denied (rollback posture).
 */
export function isDiscountStackingMutationGateActive(
  _env: NodeJS.ProcessEnv = process.env,
): boolean {
  return true;
}

function scopesOverlap(
  a: DiscountStackingScope,
  b: DiscountStackingScope,
): boolean {
  if (a.subscriptionItemId == null || b.subscriptionItemId == null) {
    return true;
  }
  return a.subscriptionItemId === b.subscriptionItemId;
}

function activeInScope(
  discount: ActiveDiscountSnapshot,
  scope: DiscountStackingScope,
): boolean {
  if (discount.status !== 'ACTIVE') {
    return false;
  }
  return scopesOverlap(
    { subscriptionItemId: discount.subscriptionItemId },
    scope,
  );
}

function stackCombinationKey(discountIds: string[]): string {
  return [...discountIds].sort().join('|');
}

/** Explicit Owner-approved multi-discount stacks (empty → deny unknown combinations). */
const APPROVED_STACK_COMBINATION_KEYS = new Set<string>([]);

export function isApprovedStackCombination(discountIds: string[]): boolean {
  if (discountIds.length <= 1) {
    return true;
  }
  return APPROVED_STACK_COMBINATION_KEYS.has(stackCombinationKey(discountIds));
}

export type ValidateDiscountStackingMutationResult =
  | { ok: true; invalidatedDiscountIds: string[] }
  | { ok: false; code: DiscountStackingPolicyErrorCode };

export function buildDiscountMutationIntent(
  replacesDiscountId?: string | null,
): DiscountMutationIntent {
  if (replacesDiscountId) {
    return {
      kind: 'REPLACE',
      replacesDiscountId,
      policyRecordId: DISCOUNT_REPLACEMENT_POLICY_RECORD_ID,
    };
  }
  return { kind: 'ADD' };
}

/**
 * Command-layer gate for add/replace discount mutations.
 *
 * Independent of `DISCOUNT_STACKING_POLICY_ENFORCED`: mutation deny is always on when the gate
 * is active (default). The policy flag only controls pricing-time collapse in `applyDiscounts`.
 */
export function validateDiscountStackingMutation(params: {
  intent: DiscountMutationIntent;
  existingActive: ActiveDiscountSnapshot[];
  scope: DiscountStackingScope;
  env?: NodeJS.ProcessEnv;
}): ValidateDiscountStackingMutationResult {
  const env = params.env ?? process.env;
  if (!isDiscountStackingMutationGateActive(env)) {
    return { ok: true, invalidatedDiscountIds: [] };
  }

  const conflicting = params.existingActive.filter((d) => activeInScope(d, params.scope));

  if (params.intent.kind === 'REPLACE') {
    const replaceIntent = params.intent;
    if (replaceIntent.policyRecordId !== DISCOUNT_REPLACEMENT_POLICY_RECORD_ID) {
      return { ok: false, code: DiscountStackingPolicyErrorCode.REPLACEMENT_TARGET_INVALID };
    }
    const target = params.existingActive.find((d) => d.id === replaceIntent.replacesDiscountId);
    if (!target) {
      return { ok: false, code: DiscountStackingPolicyErrorCode.REPLACEMENT_TARGET_INVALID };
    }
    if (target.status !== 'ACTIVE') {
      return { ok: false, code: DiscountStackingPolicyErrorCode.REPLACEMENT_TARGET_NOT_ACTIVE };
    }
    if (!scopesOverlap({ subscriptionItemId: target.subscriptionItemId }, params.scope)) {
      return { ok: false, code: DiscountStackingPolicyErrorCode.REPLACEMENT_SCOPE_MISMATCH };
    }
    const otherConflicts = conflicting.filter((d) => d.id !== target.id);
    if (otherConflicts.length > 0) {
      return { ok: false, code: DiscountStackingPolicyErrorCode.UNAPPROVED_STACK_COMBINATION };
    }
    return { ok: true, invalidatedDiscountIds: [target.id] };
  }

  if (conflicting.length === 0) {
    return { ok: true, invalidatedDiscountIds: [] };
  }

  return { ok: false, code: DiscountStackingPolicyErrorCode.STACKING_MUTATION_DENIED };
}

/**
 * Restrict resolved discounts used for pricing math when stacking is not approved.
 */
export function resolveDiscountsForStackingPolicy(
  discounts: ResolvedDiscount[],
  env: NodeJS.ProcessEnv = process.env,
): ResolvedDiscount[] {
  if (!isDiscountStackingPolicyEnforced(env) || discounts.length <= 1) {
    return discounts;
  }

  const ids = discounts.map((d) => d.id);
  if (isApprovedStackCombination(ids)) {
    return discounts;
  }

  // Flag on + unknown / unapproved stacks → single effective discount (lowest sortOrder, then earliest validFrom).
  const sorted = [...discounts].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.validFrom.getTime() - b.validFrom.getTime();
  });
  return [sorted[0]];
}