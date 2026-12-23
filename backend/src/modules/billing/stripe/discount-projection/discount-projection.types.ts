import type { BillingStripeMode } from '@prisma/client';
import type { CbeDiscountProjectionCommandV1 } from '../../contracts/cbe';
import type { DiscountProjectionFailureCode, DiscountProjectionStatus } from './discount-projection-state';

export interface DiscountProjectionExecutionContext {
  organizationId: string;
  stripeMode: BillingStripeMode;
  stripeSubscriptionId: string;
  stripeCustomerId: string | null;
  currentPeriodEnd: Date | null;
}

export type DiscountProjectionExecutionResult =
  | {
      ok: true;
      status: DiscountProjectionStatus;
      intentHash: string;
      stripeCouponId?: string;
      pausedCollection: boolean;
    }
  | {
      ok: false;
      status: DiscountProjectionStatus;
      failureCode: DiscountProjectionFailureCode;
      message: string;
      pausedCollection: boolean;
      retryable: boolean;
    };

export interface DiscountProjectionStripePort {
  createCoupon(input: {
    params: Record<string, unknown>;
    idempotencyKey: string;
  }): Promise<{ id: string }>;
  updateSubscription(input: {
    stripeSubscriptionId: string;
    params: Record<string, unknown>;
    idempotencyKey: string;
  }): Promise<void>;
  pauseSubscriptionCollection(input: {
    stripeSubscriptionId: string;
    behavior: 'keep_as_draft' | 'void';
    idempotencyKey: string;
  }): Promise<void>;
  resumeSubscriptionCollection(input: {
    stripeSubscriptionId: string;
    idempotencyKey: string;
  }): Promise<void>;
}

export type DiscountProjectionCommandInput = CbeDiscountProjectionCommandV1;