import { Injectable, OnModuleInit } from '@nestjs/common';
import { Counter, Gauge, Histogram } from 'prom-client';
import { TripMetricsService } from '@modules/observability/trip-metrics.service';

/**
 * Low-cardinality Prometheus metrics for SaaS billing Stripe ingest, reconciliation, and sync guards.
 * Never label with organizationId, customer ids, or PCI-bearing fields.
 */
@Injectable()
export class BillingStripeMetricsService implements OnModuleInit {
  readonly webhookIngest: Counter<string>;
  readonly webhookLagSeconds: Histogram<string>;
  readonly webhookProcessingSeconds: Histogram<string>;
  readonly reconciliationBatchSeconds: Histogram<string>;
  readonly reconciliationSubscriptionScanSeconds: Histogram<string>;
  readonly reconciliationDrift: Counter<string>;
  readonly outboundSyncPrevented: Counter<string>;
  readonly outboxDeadLetter: Gauge<string>;
  readonly webhookBacklog: Gauge<string>;
  readonly openReconciliationDrift: Gauge<string>;
  readonly outboxReplay: Counter<string>;

  constructor(private readonly tripMetrics: TripMetricsService) {
    const register = this.tripMetrics.registry;

    this.webhookIngest = new Counter({
      name: 'synqdrive_billing_stripe_webhook_ingest_total',
      help: 'SaaS billing Stripe webhook ingest outcomes',
      labelNames: ['event_type', 'outcome'],
      registers: [register],
    });

    this.webhookLagSeconds = new Histogram({
      name: 'synqdrive_billing_stripe_webhook_lag_seconds',
      help: 'Seconds between Stripe event creation and billing webhook processing',
      labelNames: ['event_type'],
      buckets: [0.5, 1, 2, 5, 15, 60, 300, 900, 3600],
      registers: [register],
    });

    this.webhookProcessingSeconds = new Histogram({
      name: 'synqdrive_billing_stripe_webhook_processing_seconds',
      help: 'SaaS billing Stripe webhook dispatch duration',
      labelNames: ['event_type', 'outcome'],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 15],
      registers: [register],
    });

    this.reconciliationBatchSeconds = new Histogram({
      name: 'synqdrive_billing_reconciliation_batch_seconds',
      help: 'Billing reconciliation batch wall time (STI-F027 observability scaffold)',
      labelNames: ['dry_run'],
      buckets: [0.25, 0.5, 1, 2, 5, 10, 30, 60, 120, 300],
      registers: [register],
    });

    this.reconciliationSubscriptionScanSeconds = new Histogram({
      name: 'synqdrive_billing_reconciliation_subscription_scan_seconds',
      help: 'Per-subscription billing reconciliation detect duration excluding rate-limit sleep',
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10],
      registers: [register],
    });

    this.reconciliationDrift = new Counter({
      name: 'synqdrive_billing_reconciliation_drift_total',
      help: 'Billing reconciliation drift findings observed in batch runs',
      labelNames: ['drift_type'],
      registers: [register],
    });

    this.outboundSyncPrevented = new Counter({
      name: 'synqdrive_billing_stripe_outbound_sync_prevented_total',
      help: 'Outbound Stripe subscription sync prevented by loop guards',
      labelNames: ['reason'],
      registers: [register],
    });

    this.outboxDeadLetter = new Gauge({
      name: 'synqdrive_billing_domain_event_outbox_dead_letter',
      help: 'Billing domain event outbox deliveries in dead-letter state',
      registers: [register],
    });

    this.webhookBacklog = new Gauge({
      name: 'synqdrive_billing_stripe_webhook_backlog',
      help: 'SaaS billing Stripe webhook rows by terminal status',
      labelNames: ['status'],
      registers: [register],
    });

    this.openReconciliationDrift = new Gauge({
      name: 'synqdrive_billing_reconciliation_open_drift',
      help: 'Unresolved billing reconciliation drifts',
      labelNames: ['severity'],
      registers: [register],
    });

    this.outboxReplay = new Counter({
      name: 'synqdrive_billing_domain_event_outbox_replay_total',
      help: 'Authorized billing domain event outbox dead-letter replays',
      labelNames: ['consumer', 'outcome'],
      registers: [register],
    });
  }

  onModuleInit(): void {
    // Metrics registered in constructor via shared registry.
  }

  recordWebhookIngest(eventType: string, outcome: string): void {
    this.webhookIngest.inc({
      event_type: normalizeMetricToken(eventType),
      outcome: normalizeMetricToken(outcome),
    });
  }

  recordWebhookLagSeconds(eventType: string, lagSeconds: number): void {
    if (!Number.isFinite(lagSeconds) || lagSeconds < 0) return;
    this.webhookLagSeconds.observe(
      { event_type: normalizeMetricToken(eventType) },
      lagSeconds,
    );
  }

  recordWebhookProcessingSeconds(
    eventType: string,
    outcome: string,
    durationSeconds: number,
  ): void {
    if (!Number.isFinite(durationSeconds) || durationSeconds < 0) return;
    this.webhookProcessingSeconds.observe(
      {
        event_type: normalizeMetricToken(eventType),
        outcome: normalizeMetricToken(outcome),
      },
      durationSeconds,
    );
  }

  recordReconciliationBatch(input: {
    dryRun: boolean;
    durationSeconds: number;
    scanned: number;
    driftCount: number;
    errorCount: number;
  }): void {
    if (!Number.isFinite(input.durationSeconds) || input.durationSeconds < 0) return;
    this.reconciliationBatchSeconds.observe(
      { dry_run: input.dryRun ? 'true' : 'false' },
      input.durationSeconds,
    );
  }

  recordReconciliationSubscriptionScan(durationSeconds: number): void {
    if (!Number.isFinite(durationSeconds) || durationSeconds < 0) return;
    this.reconciliationSubscriptionScanSeconds.observe(durationSeconds);
  }

  recordReconciliationDrift(driftType: string): void {
    this.reconciliationDrift.inc({ drift_type: normalizeMetricToken(driftType) });
  }

  recordOutboundSyncPrevented(reason: string): void {
    this.outboundSyncPrevented.inc({ reason: normalizeMetricToken(reason) });
  }

  recordOutboxReplay(outcome: string, consumer = 'billing.primary'): void {
    this.outboxReplay.inc({
      consumer: normalizeMetricToken(consumer),
      outcome: normalizeMetricToken(outcome),
    });
  }
}

function normalizeMetricToken(value: string): string {
  return value.replace(/[^a-zA-Z0-9_:]/g, '_').slice(0, 64) || 'unknown';
}