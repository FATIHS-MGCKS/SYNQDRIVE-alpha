import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  BillingDomainEventOutboxDeliveryStatus,
  BillingReconciliationDriftSeverity,
  StripeWebhookEventStatus,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { BillingStripeMetricsService } from './billing-stripe-metrics.service';

const WEBHOOK_BACKLOG_STATUSES: StripeWebhookEventStatus[] = [
  StripeWebhookEventStatus.RECEIVED,
  StripeWebhookEventStatus.FAILED,
  StripeWebhookEventStatus.UNRESOLVED_MAPPING,
];

const DRIFT_SEVERITIES: BillingReconciliationDriftSeverity[] = [
  BillingReconciliationDriftSeverity.INFO,
  BillingReconciliationDriftSeverity.WARNING,
  BillingReconciliationDriftSeverity.CRITICAL,
];

/**
 * Refreshes billing Stripe gauges that require DB aggregation (DLQ depth, backlog, drift counts).
 */
@Injectable()
export class BillingStripeMetricsRefreshService {
  private readonly logger = new Logger(BillingStripeMetricsRefreshService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: BillingStripeMetricsService,
  ) {}

  @Cron('*/5 * * * *')
  async refreshBillingStripeGauges(): Promise<void> {
    try {
      const [deadLetter, webhookCounts, driftCounts] = await Promise.all([
        this.prisma.billingDomainEventOutboxDelivery.count({
          where: { status: BillingDomainEventOutboxDeliveryStatus.DEAD_LETTER },
        }),
        Promise.all(
          WEBHOOK_BACKLOG_STATUSES.map(async (status) => ({
            status,
            count: await this.prisma.stripeWebhookEvent.count({ where: { status } }),
          })),
        ),
        Promise.all(
          DRIFT_SEVERITIES.map(async (severity) => ({
            severity,
            count: await this.prisma.billingReconciliationDrift.count({
              where: { resolvedAt: null, severity },
            }),
          })),
        ),
      ]);

      this.metrics.outboxDeadLetter.set(deadLetter);
      for (const row of webhookCounts) {
        this.metrics.webhookBacklog.set({ status: row.status }, row.count);
      }
      for (const row of driftCounts) {
        this.metrics.openReconciliationDrift.set({ severity: row.severity }, row.count);
      }
    } catch (err: unknown) {
      this.logger.debug(
        `Billing Stripe gauge refresh skipped: ${(err as Error).message}`,
      );
    }
  }
}