import { DiscountProjectionFailureCode, DiscountProjectionStatus } from './discount-projection-state';

export const DISCOUNT_PROJECTION_AT_RISK_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DISCOUNT_PROJECTION_STEADY_WINDOW_MS = 72 * 60 * 60 * 1000;

export const StripePauseCollectionBehavior = {
  KEEP_AS_DRAFT: 'keep_as_draft',
  VOID: 'void',
} as const;

export type CollectionPosture = 'NORMAL' | 'PAUSE_COLLECTION' | 'DEFER_RETRY';

export function isInsideAtRiskWindow(params: {
  currentPeriodEnd: Date | null | undefined;
  now?: Date;
  atRiskWindowMs?: number;
}): boolean {
  const now = params.now ?? new Date();
  const end = params.currentPeriodEnd;
  if (!end) {
    return false;
  }
  const windowMs = params.atRiskWindowMs ?? DISCOUNT_PROJECTION_AT_RISK_WINDOW_MS;
  const msToEnd = end.getTime() - now.getTime();
  return msToEnd > 0 && msToEnd <= windowMs;
}

export function resolveFailureStatus(errorCode: DiscountProjectionFailureCode): DiscountProjectionStatus {
  switch (errorCode) {
    case DiscountProjectionFailureCode.MAPPING_UNSUPPORTED:
    case DiscountProjectionFailureCode.TENANT_SCOPE_VIOLATION:
    case DiscountProjectionFailureCode.SUBSCRIPTION_NOT_FOUND:
    case DiscountProjectionFailureCode.STRIPE_SUBSCRIPTION_MISSING:
    case DiscountProjectionFailureCode.PROVIDER_INVALID_REQUEST:
      return DiscountProjectionStatus.PROJECTED_FAILED_PERMANENT;
    case DiscountProjectionFailureCode.PROVIDER_TRANSIENT:
    case DiscountProjectionFailureCode.STRIPE_NOT_CONFIGURED:
      return DiscountProjectionStatus.PROJECTED_FAILED_TRANSIENT;
    case DiscountProjectionFailureCode.HASH_MISMATCH:
      return DiscountProjectionStatus.RECOVERY_IN_PROGRESS;
    default:
      return DiscountProjectionStatus.PROJECTED_FAILED_TRANSIENT;
  }
}

export function resolveCollectionPosture(input: {
  projectionStatus: DiscountProjectionStatus;
  failSafeBlockCharges: boolean;
  insideAtRiskWindow: boolean;
}): CollectionPosture {
  if (!input.failSafeBlockCharges) {
    return 'NORMAL';
  }
  if (
    input.projectionStatus === DiscountProjectionStatus.PROJECTED_OK ||
    input.projectionStatus === DiscountProjectionStatus.PROJECTED_PENDING
  ) {
    return 'NORMAL';
  }
  if (
    input.projectionStatus === DiscountProjectionStatus.PROJECTED_FAILED_TRANSIENT &&
    !input.insideAtRiskWindow
  ) {
    return 'DEFER_RETRY';
  }
  if (
    input.projectionStatus === DiscountProjectionStatus.PROJECTED_FAILED_PERMANENT ||
    input.projectionStatus === DiscountProjectionStatus.RECOVERY_IN_PROGRESS ||
    (input.projectionStatus === DiscountProjectionStatus.PROJECTED_FAILED_TRANSIENT &&
      input.insideAtRiskWindow)
  ) {
    return 'PAUSE_COLLECTION';
  }
  return 'NORMAL';
}

export function shouldApplyPauseCollection(posture: CollectionPosture): boolean {
  return posture === 'PAUSE_COLLECTION';
}

export function canResumeNormalCollection(input: {
  projectionStatus: DiscountProjectionStatus;
  hashMatches: boolean;
}): boolean {
  return input.projectionStatus === DiscountProjectionStatus.PROJECTED_OK && input.hashMatches;
}