import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BillingStripeMode } from '@prisma/client';
import Stripe from 'stripe';
import { PrismaService } from '@shared/database/prisma.service';
import type { CbeDiscountProjectionCommandV1 } from '../../contracts/cbe';
import { parseDiscountProjectionCommand } from '../../domain/discount-projection-command';
import { getStripeClient } from '../../stripe-client.util';
import { resolveStripeEnvironment } from '@shared/stripe/stripe-environment.util';
import {
  buildStripeDiscountCouponIdempotencyKey,
  buildStripePauseCollectionIdempotencyKey,
  buildStripeSubscriptionDiscountIdempotencyKey,
} from './discount-projection-idempotency';
import {
  computeDiscountIntentHash,
  buildStripeSubscriptionProjectionMetadata,
} from './discount-projection-hash';
import {
  canResumeNormalCollection,
  isInsideAtRiskWindow,
  resolveCollectionPosture,
  resolveFailureStatus,
  shouldApplyPauseCollection,
  StripePauseCollectionBehavior,
} from './discount-projection-financial-safety';
import {
  resolveDiscountProjectionMapping,
  type ResolvedDiscountProjectionMapping,
} from './discount-projection-mapping';
import {
  DiscountProjectionFailureCode,
  DiscountProjectionStatus,
} from './discount-projection-state';
import type {
  DiscountProjectionExecutionContext,
  DiscountProjectionExecutionResult,
  DiscountProjectionStripePort,
} from './discount-projection.types';

@Injectable()
export class StripeDiscountProjectionService {
  private readonly logger = new Logger(StripeDiscountProjectionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async executeCommand(
    commandInput: CbeDiscountProjectionCommandV1,
    stripePort?: DiscountProjectionStripePort,
  ): Promise<DiscountProjectionExecutionResult> {
    const parsed = parseDiscountProjectionCommand(commandInput);
    if (!parsed.ok) {
      return this.failPermanent(
        DiscountProjectionFailureCode.PROVIDER_INVALID_REQUEST,
        parsed.rejectCode,
        false,
      );
    }
    const command = parsed.command;

    const context = await this.loadExecutionContext(command);
    if (!context.ok) {
      return context.result;
    }

    const mappingResult = resolveDiscountProjectionMapping(command);
    if (!mappingResult.ok) {
      const status = DiscountProjectionStatus.PROJECTED_FAILED_PERMANENT;
      const paused = await this.applyFinancialSafety({
        command,
        context: context.context,
        status,
        failSafeBlockCharges: command.failSafeBlockCharges ?? true,
        stripePort: stripePort ?? this.buildDefaultStripePort(),
        intentHash: 'unsupported',
      });
      return {
        ok: false,
        status,
        failureCode: DiscountProjectionFailureCode.MAPPING_UNSUPPORTED,
        message: mappingResult.reason,
        pausedCollection: paused,
        retryable: false,
      };
    }

    const intentHash = computeDiscountIntentHash({
      command,
      mapping: mappingResult.mapping,
    });

    const stripe = stripePort ?? this.buildDefaultStripePort();
    if (!stripe) {
      const status = DiscountProjectionStatus.PROJECTED_FAILED_TRANSIENT;
      return {
        ok: false,
        status,
        failureCode: DiscountProjectionFailureCode.STRIPE_NOT_CONFIGURED,
        message: DiscountProjectionFailureCode.STRIPE_NOT_CONFIGURED,
        pausedCollection: false,
        retryable: true,
      };
    }

    try {
      await this.runOperation({
        command,
        mapping: mappingResult.mapping,
        context: context.context,
        intentHash,
        stripe,
      });

      const resumed = await this.maybeResumeCollection({
        command,
        context: context.context,
        intentHash,
        stripe,
      });

      await this.persistStripeCouponMirror(command, context.context.stripeMode);

      return {
        ok: true,
        status: DiscountProjectionStatus.PROJECTED_OK,
        intentHash,
        pausedCollection: !resumed,
      };
    } catch (error) {
      return this.handleProviderError({
        error,
        command,
        context: context.context,
        intentHash,
        stripePort: stripe,
      });
    }
  }

  private async loadExecutionContext(
    command: CbeDiscountProjectionCommandV1,
  ): Promise<
    | { ok: true; context: DiscountProjectionExecutionContext }
    | { ok: false; result: DiscountProjectionExecutionResult }
  > {
    const subscription = await this.prisma.billingSubscription.findUnique({
      where: { id: command.billingSubscriptionId },
      select: {
        id: true,
        organizationId: true,
        stripeSubscriptionId: true,
        stripeCustomerId: true,
        stripeMode: true,
        currentPeriodEnd: true,
      },
    });

    if (!subscription) {
      return {
        ok: false,
        result: await this.failPermanentWithoutStripeContext(
          DiscountProjectionFailureCode.SUBSCRIPTION_NOT_FOUND,
          'SUBSCRIPTION_NOT_FOUND',
        ),
      };
    }

    const stripeMode =
      subscription.stripeMode ?? this.resolveRuntimeStripeMode() ?? BillingStripeMode.TEST;

    if (subscription.organizationId !== command.organizationId) {
      return {
        ok: false,
        result: await this.failPermanentWithOptionalFinancialSafety({
          command,
          failureCode: DiscountProjectionFailureCode.TENANT_SCOPE_VIOLATION,
          message: 'TENANT_SCOPE_VIOLATION',
          context:
            subscription.stripeSubscriptionId != null
              ? {
                  organizationId: subscription.organizationId,
                  stripeMode,
                  stripeSubscriptionId: subscription.stripeSubscriptionId,
                  stripeCustomerId: subscription.stripeCustomerId,
                  currentPeriodEnd: subscription.currentPeriodEnd,
                }
              : undefined,
        }),
      };
    }

    if (!subscription.stripeSubscriptionId) {
      return {
        ok: false,
        result: await this.failPermanentWithoutStripeContext(
          DiscountProjectionFailureCode.STRIPE_SUBSCRIPTION_MISSING,
          'STRIPE_SUBSCRIPTION_MISSING',
        ),
      };
    }

    return {
      ok: true,
      context: {
        organizationId: subscription.organizationId,
        stripeMode,
        stripeSubscriptionId: subscription.stripeSubscriptionId,
        stripeCustomerId: subscription.stripeCustomerId,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
    };
  }

  private resolveRuntimeStripeMode(): BillingStripeMode | null {
    const resolved = resolveStripeEnvironment({
      nodeEnv: process.env.NODE_ENV,
      secretKey: this.configService.get<string>('stripe.secretKey'),
      explicitEnvironment: this.configService.get<string>('stripe.environment'),
      allowTestInProduction:
        this.configService.get<string>('stripe.allowTestInProduction') === 'true',
    });
    return resolved.billingStripeMode;
  }

  private buildDefaultStripePort(): DiscountProjectionStripePort | null {
    const secretKey = this.configService.get<string>('stripe.secretKey');
    const client = getStripeClient(secretKey);
    if (!client) {
      return null;
    }
    return this.createStripePort(client);
  }

  createStripePort(client: Stripe): DiscountProjectionStripePort {
    return {
      createCoupon: async ({ params, idempotencyKey }) =>
        client.coupons.create(params as Stripe.CouponCreateParams, { idempotencyKey }),
      updateSubscription: async ({ stripeSubscriptionId, params, idempotencyKey }) => {
        await client.subscriptions.update(stripeSubscriptionId, params as Stripe.SubscriptionUpdateParams, {
          idempotencyKey,
        });
      },
      pauseSubscriptionCollection: async ({ stripeSubscriptionId, behavior, idempotencyKey }) => {
        await client.subscriptions.update(
          stripeSubscriptionId,
          {
            pause_collection: { behavior },
          },
          { idempotencyKey },
        );
      },
      resumeSubscriptionCollection: async ({ stripeSubscriptionId, idempotencyKey }) => {
        await client.subscriptions.update(
          stripeSubscriptionId,
          { pause_collection: '' },
          { idempotencyKey },
        );
      },
    };
  }

  private async runOperation(input: {
    command: CbeDiscountProjectionCommandV1;
    mapping: ResolvedDiscountProjectionMapping;
    context: DiscountProjectionExecutionContext;
    intentHash: string;
    stripe: DiscountProjectionStripePort;
  }) {
    const { command, mapping, context, intentHash, stripe } = input;
    const metadata = buildStripeSubscriptionProjectionMetadata({
      status: DiscountProjectionStatus.PROJECTED_PENDING,
      hash: intentHash,
      revision: command.revision,
    });

    switch (command.operation) {
      case 'CREATE_COUPON': {
        const couponParams: Record<string, unknown> = {
          duration: mapping.duration,
          name: `synqdrive-${command.billingDiscountId}`,
          metadata: {
            synqdriveBillingDiscountId: command.billingDiscountId,
            synqdriveRevision: String(command.revision),
          },
        };
        if (mapping.percentOff != null) {
          couponParams.percent_off = mapping.percentOff;
        }
        if (mapping.amountOffMinor != null && mapping.currency) {
          couponParams.amount_off = mapping.amountOffMinor;
          couponParams.currency = mapping.currency.toLowerCase();
        }
        const coupon = await stripe.createCoupon({
          params: couponParams,
          idempotencyKey: buildStripeDiscountCouponIdempotencyKey({
            billingDiscountId: command.billingDiscountId,
            revision: command.revision,
            validTo: command.validTo,
            operation: command.operation,
          }),
        });
        await this.prisma.billingDiscount.update({
          where: { id: command.billingDiscountId },
          data: {
            stripeCouponId: coupon.id,
            stripeMode: context.stripeMode,
          },
        });
        await stripe.updateSubscription({
          stripeSubscriptionId: context.stripeSubscriptionId,
          params: {
            discounts: [{ coupon: coupon.id }],
            metadata: {
              ...metadata,
              synqdriveDiscountProjectionStatus: DiscountProjectionStatus.PROJECTED_OK,
            },
          },
          idempotencyKey: buildStripeSubscriptionDiscountIdempotencyKey({
            billingDiscountId: command.billingDiscountId,
            revision: command.revision,
            operation: 'ATTACH',
          }),
        });
        return;
      }
      case 'ATTACH':
      case 'UPDATE': {
        const discount = await this.prisma.billingDiscount.findUnique({
          where: { id: command.billingDiscountId },
          select: { stripeCouponId: true },
        });
        let couponId = discount?.stripeCouponId;
        if (!couponId && mapping.percentOff != null) {
          const created = await stripe.createCoupon({
            params: {
              percent_off: mapping.percentOff,
              duration: mapping.duration,
              metadata: { synqdriveBillingDiscountId: command.billingDiscountId },
            },
            idempotencyKey: buildStripeDiscountCouponIdempotencyKey({
              billingDiscountId: command.billingDiscountId,
              revision: command.revision,
              validTo: command.validTo,
              operation: 'CREATE_COUPON',
            }),
          });
          couponId = created.id;
          await this.prisma.billingDiscount.update({
            where: { id: command.billingDiscountId },
            data: { stripeCouponId: couponId, stripeMode: context.stripeMode },
          });
        }
        if (!couponId) {
          throw new Error('COUPON_MISSING_FOR_ATTACH');
        }
        await stripe.updateSubscription({
          stripeSubscriptionId: context.stripeSubscriptionId,
          params: {
            discounts: [{ coupon: couponId }],
            metadata: {
              ...metadata,
              synqdriveDiscountProjectionStatus: DiscountProjectionStatus.PROJECTED_OK,
            },
          },
          idempotencyKey: buildStripeSubscriptionDiscountIdempotencyKey({
            billingDiscountId: command.billingDiscountId,
            revision: command.revision,
            operation: command.operation,
          }),
        });
        return;
      }
      case 'DETACH':
      case 'EXPIRE': {
        await stripe.updateSubscription({
          stripeSubscriptionId: context.stripeSubscriptionId,
          params: {
            discounts: [],
            metadata: {
              ...metadata,
              synqdriveDiscountProjectionStatus: DiscountProjectionStatus.PROJECTED_OK,
            },
          },
          idempotencyKey: buildStripeSubscriptionDiscountIdempotencyKey({
            billingDiscountId: command.billingDiscountId,
            revision: command.revision,
            operation: command.operation,
          }),
        });
        return;
      }
      case 'RECONCILE_DRIFT': {
        await stripe.updateSubscription({
          stripeSubscriptionId: context.stripeSubscriptionId,
          params: {
            metadata: {
              ...metadata,
              synqdriveDiscountProjectionStatus: DiscountProjectionStatus.PROJECTED_OK,
            },
          },
          idempotencyKey: buildStripeSubscriptionDiscountIdempotencyKey({
            billingDiscountId: command.billingDiscountId,
            revision: command.revision,
            operation: command.operation,
          }),
        });
        return;
      }
      default:
        throw new Error('UNSUPPORTED_OPERATION');
    }
  }

  private async maybeResumeCollection(input: {
    command: CbeDiscountProjectionCommandV1;
    context: DiscountProjectionExecutionContext;
    intentHash: string;
    stripe: DiscountProjectionStripePort;
  }): Promise<boolean> {
    if (
      !canResumeNormalCollection({
        projectionStatus: DiscountProjectionStatus.PROJECTED_OK,
        hashMatches: true,
      })
    ) {
      return false;
    }
    await input.stripe.resumeSubscriptionCollection({
      stripeSubscriptionId: input.context.stripeSubscriptionId,
      idempotencyKey: buildStripePauseCollectionIdempotencyKey({
        billingSubscriptionId: input.command.billingSubscriptionId,
        revision: input.command.revision,
      }),
    });
    return true;
  }

  private async applyFinancialSafety(input: {
    command: CbeDiscountProjectionCommandV1;
    context: DiscountProjectionExecutionContext;
    status: DiscountProjectionStatus;
    failSafeBlockCharges: boolean;
    stripePort?: DiscountProjectionStripePort | null;
    intentHash: string;
  }): Promise<boolean> {
    const insideAtRisk = isInsideAtRiskWindow({
      currentPeriodEnd: input.context.currentPeriodEnd,
    });
    const posture = resolveCollectionPosture({
      projectionStatus: input.status,
      failSafeBlockCharges: input.failSafeBlockCharges,
      insideAtRiskWindow: insideAtRisk,
    });
    const stripePort = input.stripePort ?? this.buildDefaultStripePort();
    if (
      !shouldApplyPauseCollection(posture) ||
      !stripePort ||
      !input.context.stripeSubscriptionId
    ) {
      return false;
    }
    await stripePort.pauseSubscriptionCollection({
      stripeSubscriptionId: input.context.stripeSubscriptionId,
      behavior: StripePauseCollectionBehavior.KEEP_AS_DRAFT,
      idempotencyKey: buildStripePauseCollectionIdempotencyKey({
        billingSubscriptionId: input.command.billingSubscriptionId,
        revision: input.command.revision,
      }),
    });
    this.logger.warn(
      `Paused Stripe collection for subscription ${input.context.stripeSubscriptionId} (${input.status})`,
    );
    return true;
  }

  private async persistStripeCouponMirror(
    command: CbeDiscountProjectionCommandV1,
    stripeMode: BillingStripeMode,
  ) {
    const row = await this.prisma.billingDiscount.findUnique({
      where: { id: command.billingDiscountId },
      select: { stripeCouponId: true },
    });
    if (row?.stripeCouponId) {
      return;
    }
    await this.prisma.billingDiscount.updateMany({
      where: { id: command.billingDiscountId, stripeCouponId: null },
      data: { stripeMode },
    });
  }

  private async handleProviderError(input: {
    error: unknown;
    command: CbeDiscountProjectionCommandV1;
    context: DiscountProjectionExecutionContext;
    intentHash: string;
    stripePort: DiscountProjectionStripePort;
  }): Promise<DiscountProjectionExecutionResult> {
    const message = input.error instanceof Error ? input.error.message : 'provider_error';
    const isTransient = this.isTransientStripeError(input.error);
    const failureCode = isTransient
      ? DiscountProjectionFailureCode.PROVIDER_TRANSIENT
      : DiscountProjectionFailureCode.PROVIDER_INVALID_REQUEST;
    const status = resolveFailureStatus(failureCode);
    const paused = await this.applyFinancialSafety({
      command: input.command,
      context: input.context,
      status,
      failSafeBlockCharges: input.command.failSafeBlockCharges ?? true,
      stripePort: input.stripePort,
      intentHash: input.intentHash,
    });
    this.logger.warn(`Discount projection failed: ${message}`);
    return {
      ok: false,
      status,
      failureCode,
      message,
      pausedCollection: paused,
      retryable: isTransient,
    };
  }

  private isTransientStripeError(error: unknown): boolean {
    if (error && typeof error === 'object' && 'type' in error) {
      const type = String((error as { type: string }).type);
      return (
        type === 'StripeConnectionError' ||
        type === 'StripeAPIError' ||
        type === 'StripeRateLimitError'
      );
    }
    return false;
  }

  private failPermanentWithoutStripeContext(
    failureCode: DiscountProjectionFailureCode,
    message: string,
  ): DiscountProjectionExecutionResult {
    return {
      ok: false,
      status: resolveFailureStatus(failureCode),
      failureCode,
      message,
      pausedCollection: false,
      retryable: false,
    };
  }

  private async failPermanentWithOptionalFinancialSafety(input: {
    command: CbeDiscountProjectionCommandV1;
    failureCode: DiscountProjectionFailureCode;
    message: string;
    context?: DiscountProjectionExecutionContext;
  }): Promise<DiscountProjectionExecutionResult> {
    const status = resolveFailureStatus(input.failureCode);
    let pausedCollection = false;
    if (input.context) {
      pausedCollection = await this.applyFinancialSafety({
        command: input.command,
        context: input.context,
        status,
        failSafeBlockCharges: input.command.failSafeBlockCharges ?? true,
        stripePort: this.buildDefaultStripePort(),
        intentHash: 'failure',
      });
    }
    return {
      ok: false,
      status,
      failureCode: input.failureCode,
      message: input.message,
      pausedCollection,
      retryable: false,
    };
  }

  private failPermanent(
    failureCode: DiscountProjectionFailureCode,
    message: string,
    _failSafeBlockCharges: boolean,
  ): DiscountProjectionExecutionResult {
    return this.failPermanentWithoutStripeContext(failureCode, message);
  }
}