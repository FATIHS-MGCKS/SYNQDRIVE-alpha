import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, StripeWebhookEventStatus } from '@prisma/client';
import Stripe from 'stripe';
import { PrismaService } from '@shared/database/prisma.service';
import { StripeEnvironmentService } from '@shared/stripe/stripe-environment.service';
import {
  constructVerifiedStripeEvent,
  formatStripeWebhookLog,
  hashStripeWebhookPayload,
  resolveBillingWebhookIngestAction,
  StripeWebhookSecurityError,
  STRIPE_WEBHOOK_SECURITY_ERROR,
} from '@shared/stripe/stripe-webhook-security.util';
import { getStripeClient } from './stripe-client.util';
import { StripeWebhookDispatcherService } from './stripe-webhook-dispatcher.service';
import { BillingStripeMetricsService } from './observability/billing-stripe-metrics.service';
import {
  isSupportedStripeBillingWebhookEvent,
} from './domain/stripe-webhook-matrix';
import {
  assertBillingWebhookLivemodeOrThrow,
  buildStoredWebhookSafePayload,
  extractStripeObjectId,
} from './stripe-webhook.util';
export interface StripeWebhookIngestResult {
  received: boolean;
  duplicate: boolean;
  eventId: string;
  type: string;
  status:
    | 'processed'
    | 'ignored'
    | 'skipped_processed'
    | 'skipped_terminal'
    | 'unresolved_mapping'
    | 'failed';
  organizationId?: string | null;
}

/** Verified ingest entry; payment_failed OPD-01 evidence fanout is implemented in {@link StripeWebhookDispatcherService}. */
@Injectable()
export class StripeWebhookService {
  private readonly logger = new Logger(StripeWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly dispatcher: StripeWebhookDispatcherService,
    private readonly stripeEnvironment: StripeEnvironmentService,
    private readonly billingMetrics: BillingStripeMetricsService,
  ) {}

  constructEvent(rawBody: Buffer, signature: string | undefined): Stripe.Event {
    const webhookSecret = this.configService.get<string>('stripe.webhookSecret');
    if (!webhookSecret) {
      throw new BadRequestException('Stripe webhook secret is not configured');
    }
    if (!signature) {
      throw new BadRequestException('Missing stripe-signature header');
    }

    const stripe = getStripeClient(this.configService.get<string>('stripe.secretKey'));
    if (!stripe) {
      throw new BadRequestException('Stripe is not configured');
    }

    const toleranceSeconds = this.configService.get<number>('stripe.webhookToleranceSeconds');

    try {
      return constructVerifiedStripeEvent(
        stripe,
        rawBody,
        signature,
        webhookSecret,
        toleranceSeconds,
      );
    } catch (err) {
      if (err instanceof StripeWebhookSecurityError) {
        throw new BadRequestException(err.message);
      }
      const message = err instanceof Error ? err.message : 'Invalid signature';
      throw new BadRequestException(`Stripe webhook signature verification failed: ${message}`);
    }
  }

  private assertWebhookLivemodeMatchesRuntime(event: Stripe.Event): void {
    assertBillingWebhookLivemodeOrThrow(this.stripeEnvironment, event.livemode);
  }

  async ingestRawWebhook(
    rawBody: Buffer,
    signature: string | undefined,
  ): Promise<StripeWebhookIngestResult> {
    const event = this.constructEvent(rawBody, signature);
    this.assertWebhookLivemodeMatchesRuntime(event);
    const payloadHash = hashStripeWebhookPayload(rawBody);
    const organizationId = await this.dispatcher.resolveOrganizationId(event);
    const safePayload = buildStoredWebhookSafePayload(event, organizationId);

    const existing = await this.prisma.stripeWebhookEvent.findUnique({
      where: { stripeEventId: event.id },
    });

    const ingestAction = resolveBillingWebhookIngestAction({
      existing,
      payloadHash,
    });

    if (ingestAction === 'payload_conflict') {
      this.logger.error(
        formatStripeWebhookLog('BILLING_PAYLOAD_HASH_MISMATCH', {
          stripeEventId: event.id,
          type: event.type,
        }),
      );
      throw new BadRequestException(
        STRIPE_WEBHOOK_SECURITY_ERROR.PAYLOAD_HASH_MISMATCH,
      );
    }

    if (ingestAction === 'skip_terminal') {
      const terminalOutcome =
        existing!.status === StripeWebhookEventStatus.PROCESSED
          ? 'skipped_processed'
          : 'skipped_terminal';
      this.billingMetrics.recordWebhookIngest(event.type, terminalOutcome);
      this.logger.log(
        formatStripeWebhookLog('BILLING_SKIP_TERMINAL', {
          stripeEventId: event.id,
          type: event.type,
          status: existing!.status,
        }),
      );
      return {
        received: true,
        duplicate: true,
        eventId: event.id,
        type: event.type,
        status:
          existing!.status === StripeWebhookEventStatus.PROCESSED
            ? 'skipped_processed'
            : 'skipped_terminal',
        organizationId: existing!.organizationId,
      };
    }

    const isRetry = ingestAction === 'retry';
    const stored = await this.ensureStoredEvent({
      event,
      payloadHash,
      safePayload,
      organizationId,
      isRetry,
      existingRetryCount: existing?.retryCount ?? 0,
    });

    if (!isSupportedStripeBillingWebhookEvent(event.type)) {
      await this.prisma.stripeWebhookEvent.update({
        where: { stripeEventId: event.id },
        data: {
          status: StripeWebhookEventStatus.IGNORED,
          processedAt: new Date(),
          errorMessage: null,
        },
      });
      this.billingMetrics.recordWebhookIngest(event.type, 'ignored');
      this.recordWebhookLag(event);
      this.logger.log(
        formatStripeWebhookLog('BILLING_IGNORED_EVENT_TYPE', {
          stripeEventId: event.id,
          type: event.type,
        }),
      );
      return {
        received: true,
        duplicate: isRetry,
        eventId: event.id,
        type: event.type,
        status: 'ignored',
        organizationId: stored.organizationId,
      };
    }

    try {
      this.recordWebhookLag(event);
      const processingStarted = Date.now();
      const result = await this.dispatcher.dispatch({ event, organizationId });
      const status = this.mapOutcomeToStatus(result.outcome);
      const responseStatus = this.mapOutcomeToResponseStatus(result.outcome);

      await this.prisma.stripeWebhookEvent.update({
        where: { stripeEventId: event.id },
        data: {
          status,
          organizationId: result.organizationId ?? organizationId,
          processedAt: new Date(),
          errorMessage: result.message ?? null,
        },
      });

      this.billingMetrics.recordWebhookIngest(event.type, responseStatus);
      this.billingMetrics.recordWebhookProcessingSeconds(
        event.type,
        responseStatus,
        (Date.now() - processingStarted) / 1000,
      );

      this.logger.log(
        formatStripeWebhookLog('BILLING_PROCESSED', {
          stripeEventId: event.id,
          type: event.type,
          status,
          organizationId: result.organizationId ?? organizationId ?? undefined,
          duplicate: isRetry,
        }),
      );

      return {
        received: true,
        duplicate: isRetry,
        eventId: event.id,
        type: event.type,
        status: responseStatus,
        organizationId: result.organizationId ?? organizationId,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Webhook processing failed';
      this.billingMetrics.recordWebhookIngest(event.type, 'failed');
      this.logger.warn(
        formatStripeWebhookLog('BILLING_PROCESS_FAILED', {
          stripeEventId: event.id,
          type: event.type,
          error: message,
        }),
      );
      await this.prisma.stripeWebhookEvent.update({
        where: { stripeEventId: event.id },
        data: {
          status: StripeWebhookEventStatus.FAILED,
          errorMessage: message.slice(0, 500),
          retryCount: (stored.retryCount ?? 0) + 1,
        },
      });
      throw err;
    }
  }

  private recordWebhookLag(event: Stripe.Event): void {
    if (typeof event.created !== 'number') {
      return;
    }
    const lagSeconds = Date.now() / 1000 - event.created;
    this.billingMetrics.recordWebhookLagSeconds(event.type, lagSeconds);
  }

  private mapOutcomeToStatus(
    outcome: 'processed' | 'ignored' | 'unresolved_mapping',
  ): StripeWebhookEventStatus {
    switch (outcome) {
      case 'ignored':
        return StripeWebhookEventStatus.IGNORED;
      case 'unresolved_mapping':
        return StripeWebhookEventStatus.UNRESOLVED_MAPPING;
      default:
        return StripeWebhookEventStatus.PROCESSED;
    }
  }

  private mapOutcomeToResponseStatus(
    outcome: 'processed' | 'ignored' | 'unresolved_mapping',
  ): StripeWebhookIngestResult['status'] {
    switch (outcome) {
      case 'ignored':
        return 'ignored';
      case 'unresolved_mapping':
        return 'unresolved_mapping';
      default:
        return 'processed';
    }
  }

  private async ensureStoredEvent(input: {
    event: Stripe.Event;
    payloadHash: string;
    safePayload: Record<string, unknown>;
    organizationId: string | null;
    isRetry: boolean;
    existingRetryCount: number;
  }): Promise<{ retryCount: number; organizationId: string | null }> {
    if (input.isRetry) {
      return this.prisma.stripeWebhookEvent.update({
        where: { stripeEventId: input.event.id },
        data: {
          type: input.event.type,
          payloadHash: input.payloadHash,
          safePayload: input.safePayload as Prisma.InputJsonValue,
          organizationId: input.organizationId,
          stripeObjectId: extractStripeObjectId(input.event),
          eventCreatedAt: new Date(input.event.created * 1000),
          retryCount: input.existingRetryCount + 1,
          status: StripeWebhookEventStatus.RECEIVED,
          errorMessage: null,
        },
      });
    }

    try {
      return await this.prisma.stripeWebhookEvent.create({
        data: {
          stripeEventId: input.event.id,
          type: input.event.type,
          status: StripeWebhookEventStatus.RECEIVED,
          organizationId: input.organizationId,
          stripeObjectId: extractStripeObjectId(input.event),
          payloadHash: input.payloadHash,
          safePayload: input.safePayload as Prisma.InputJsonValue,
          eventCreatedAt: new Date(input.event.created * 1000),
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const raced = await this.prisma.stripeWebhookEvent.findUnique({
          where: { stripeEventId: input.event.id },
        });
        if (raced && resolveBillingWebhookIngestAction({
          existing: raced,
          payloadHash: input.payloadHash,
        }) === 'skip_terminal') {
          return raced;
        }
        return this.ensureStoredEvent({
          ...input,
          isRetry: true,
          existingRetryCount: raced?.retryCount ?? 0,
        });
      }
      throw error;
    }
  }
}
