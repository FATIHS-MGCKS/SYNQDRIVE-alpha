import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StripeWebhookEventStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  formatStripeWebhookLog,
  isHardTerminalBillingWebhookStatus,
} from '@shared/stripe/stripe-webhook-security.util';
import { StripeWebhookDispatcherService } from './stripe-webhook-dispatcher.service';
import { isSupportedStripeBillingWebhookEvent } from './domain/stripe-webhook-matrix';
import { parseReplayableStripeEvent } from './stripe-webhook.util';

export type StripeWebhookReplayOutcome =
  | 'skipped_disabled'
  | 'skipped_missing'
  | 'skipped_terminal'
  | 'skipped_unsupported'
  | 'processed'
  | 'ignored'
  | 'unresolved_mapping'
  | 'failed';

/**
 * Optional async wrapper for webhook processing.
 * Store-first ingest remains synchronous; replay handles STUCK_WEBHOOK recovery (F006).
 */
@Injectable()
export class StripeWebhookProcessorService {
  private readonly logger = new Logger(StripeWebhookProcessorService.name);
  private readonly queue = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly dispatcher: StripeWebhookDispatcherService,
  ) {}

  shouldProcessAsync(eventType: string): boolean {
    return (
      eventType.startsWith('invoice.') ||
      eventType.startsWith('customer.subscription.') ||
      eventType.startsWith('payment_intent.')
    );
  }

  isReplayEnabled(): boolean {
    return this.configService.get<boolean>('stripe.webhookReplayEnabled') !== false;
  }

  isMappingRetryEnabled(): boolean {
    return this.configService.get<boolean>('stripe.webhookMappingRetryEnabled') !== false;
  }

  async processStoredEvent(stripeEventId: string): Promise<StripeWebhookReplayOutcome> {
    if (!this.isReplayEnabled()) {
      return 'skipped_disabled';
    }
    if (this.queue.has(stripeEventId)) {
      return 'skipped_missing';
    }
    this.queue.add(stripeEventId);

    try {
      const row = await this.prisma.stripeWebhookEvent.findUnique({
        where: { stripeEventId },
      });
      if (!row) {
        return 'skipped_missing';
      }
      if (isHardTerminalBillingWebhookStatus(row.status)) {
        return 'skipped_terminal';
      }

      const event = parseReplayableStripeEvent(row.safePayload);
      if (!event) {
        this.logger.warn(
          formatStripeWebhookLog('BILLING_REPLAY_MISSING_SNAPSHOT', {
            stripeEventId,
            type: row.type,
          }),
        );
        return 'skipped_missing';
      }

      if (!isSupportedStripeBillingWebhookEvent(event.type)) {
        await this.prisma.stripeWebhookEvent.update({
          where: { stripeEventId },
          data: {
            status: StripeWebhookEventStatus.IGNORED,
            processedAt: new Date(),
            errorMessage: null,
          },
        });
        return 'ignored';
      }

      const organizationId =
        row.organizationId ?? (await this.dispatcher.resolveOrganizationId(event));

      const result = await this.dispatcher.dispatch({ event, organizationId });
      const status = this.mapOutcomeToStatus(result.outcome);

      await this.prisma.stripeWebhookEvent.update({
        where: { stripeEventId },
        data: {
          status,
          organizationId: result.organizationId ?? organizationId,
          processedAt: new Date(),
          errorMessage: result.message ?? null,
          retryCount: { increment: 1 },
        },
      });

      this.logger.log(
        formatStripeWebhookLog('BILLING_REPLAY_DISPATCHED', {
          stripeEventId,
          type: event.type,
          status,
          organizationId: result.organizationId ?? organizationId ?? undefined,
        }),
      );

      if (result.outcome === 'unresolved_mapping') {
        return 'unresolved_mapping';
      }
      if (result.outcome === 'ignored') {
        return 'ignored';
      }
      return 'processed';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Webhook replay failed';
      await this.prisma.stripeWebhookEvent.update({
        where: { stripeEventId },
        data: {
          status: StripeWebhookEventStatus.FAILED,
          errorMessage: message.slice(0, 500),
          retryCount: { increment: 1 },
        },
      });
      this.logger.warn(
        formatStripeWebhookLog('BILLING_REPLAY_FAILED', {
          stripeEventId,
          error: message,
        }),
      );
      return 'failed';
    } finally {
      this.queue.delete(stripeEventId);
    }
  }

  async reprocessUnresolvedMappingEvents(limit = 20): Promise<number> {
    if (!this.isMappingRetryEnabled()) {
      return 0;
    }

    const rows = await this.prisma.stripeWebhookEvent.findMany({
      where: { status: StripeWebhookEventStatus.UNRESOLVED_MAPPING },
      orderBy: { createdAt: 'asc' },
      take: limit,
      select: { stripeEventId: true },
    });

    let remediated = 0;
    for (const row of rows) {
      const outcome = await this.processStoredEvent(row.stripeEventId);
      if (outcome === 'processed') {
        remediated += 1;
      }
    }
    return remediated;
  }

  enqueueProcessing(stripeEventId: string): void {
    if (!this.isReplayEnabled()) {
      return;
    }
    setImmediate(() => {
      void this.processStoredEvent(stripeEventId).catch((error) => {
        const message = error instanceof Error ? error.message : 'unknown';
        this.logger.warn(`Async webhook processing failed for ${stripeEventId}: ${message}`);
      });
    });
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
}