import { TripMetricsService } from '@modules/observability/trip-metrics.service';
import { BillingStripeMetricsService } from './billing-stripe-metrics.service';

describe('BillingStripeMetricsService (STI-P2-PR-020 scaffold)', () => {
  let tripMetrics: TripMetricsService;
  let metrics: BillingStripeMetricsService;

  beforeEach(() => {
    tripMetrics = new TripMetricsService();
    metrics = new BillingStripeMetricsService(tripMetrics);
  });

  it('registers SaaS billing Stripe metrics on the shared Prometheus registry (ACC-F027-PERF-P95 scaffold)', async () => {
    metrics.recordWebhookIngest('customer.updated', 'processed');
    metrics.recordWebhookLagSeconds('customer.updated', 1.5);
    metrics.recordWebhookProcessingSeconds('customer.updated', 'processed', 0.12);
    metrics.recordReconciliationBatch({
      dryRun: false,
      durationSeconds: 2.5,
      scanned: 10,
      driftCount: 0,
      errorCount: 0,
    });
    metrics.recordReconciliationSubscriptionScan(0.08);
    metrics.recordReconciliationDrift('QUANTITY_MISMATCH');
    metrics.recordOutboundSyncPrevented('origin_guard');
    metrics.recordOutboxReplay('delivered');
    metrics.recordWebhookIngest('foo/bar\x00baz', 'ok');

    const json = await tripMetrics.registry.getMetricsAsJSON();
    const names = json.map((m) => m.name);
    const ingest = json.find((m) => m.name === 'synqdrive_billing_stripe_webhook_ingest_total');
    expect(
      ingest?.values?.some(
        (v) => v.labels?.event_type === 'foo_bar_baz' && v.labels?.outcome === 'ok',
      ),
    ).toBe(true);

    expect(names).toEqual(
      expect.arrayContaining([
        'synqdrive_billing_stripe_webhook_ingest_total',
        'synqdrive_billing_stripe_webhook_lag_seconds',
        'synqdrive_billing_stripe_webhook_processing_seconds',
        'synqdrive_billing_reconciliation_batch_seconds',
        'synqdrive_billing_reconciliation_subscription_scan_seconds',
        'synqdrive_billing_reconciliation_drift_total',
        'synqdrive_billing_stripe_outbound_sync_prevented_total',
        'synqdrive_billing_domain_event_outbox_replay_total',
      ]),
    );
  });
});