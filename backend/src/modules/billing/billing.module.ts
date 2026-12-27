import { Module } from '@nestjs/common';
import { OutboundEmailModule } from '@modules/outbound-email/outbound-email.module';
import { BillingController } from './billing.controller';
import { StripeWebhookController } from './stripe-webhook.controller';
import { BillingService } from './billing.service';
import { PricebookService } from './pricebook.service';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { PriceVersionAssignabilityService } from './price-version-assignability.service';
import { SubscriptionPriceAssignmentService } from './subscription-price-assignment.service';
import { SubscriptionScheduledPriceAssignmentExecutorService } from './subscription-scheduled-price-assignment.executor.service';
import { SubscriptionScheduledPriceAssignmentWorkerService } from './subscription-scheduled-price-assignment.worker.service';
import { PricebookSafeDeleteRuntimeAttestationService } from './pricebook-safe-delete-runtime-attestation.service';
import { PricebookMutationsDrainingGuard } from './pricebook-mutations-draining.guard';
import { BillingFinancialPermissionGuard } from './billing-financial-permission.guard';
import { BillingUsageService } from './billing-usage.service';
import { BillingAuditService } from './billing-audit.service';
import { BillableVehiclesService } from './billable-vehicles.service';
import { BillingPriceResolutionService } from './billing-price-resolution.service';
import { BillingSummaryService } from './billing-summary.service';
import { TenantSubscriptionOverviewService } from './tenant-subscription-overview.service';
import { TenantBillingInvoicesService } from './tenant-billing-invoices.service';
import { TenantBillingPaymentsService } from './tenant-billing-payments.service';
import { TenantBillingPaymentMethodsService } from './tenant-billing-payment-methods.service';
import { TenantBillingVehicleLicensesService } from './tenant-billing-vehicle-licenses.service';
import { TenantBillingTariffService } from './tenant-billing-tariff.service';
import { TenantBillableVehiclesListService } from './tenant-billable-vehicles-list.service';
import { TenantVehicleBillingChangesService } from './tenant-vehicle-billing-changes.service';
import { TenantBillingPaymentsListService } from './tenant-billing-payments-list.service';
import { TenantBillingContractHistoryService } from './tenant-billing-contract-history.service';
import { TenantBillingEmailHistoryService } from './tenant-billing-email-history.service';
import { BillingAdminService } from './billing-admin.service';
import { StripePreparedService } from './stripe-prepared.service';
import { StripeBillingService } from './stripe-billing.service';
import { StripeInvoiceMirrorService } from './stripe-invoice-mirror.service';
import { StripeWebhookService } from './stripe-webhook.service';
import { StripeBillingAdapter } from './adapters/stripe-billing.adapter';
import { BillingEventPublisher } from './events/billing-event.publisher';
import { BillingStripeSyncListenerService } from './events/billing-stripe-sync.listener.service';
import {
  DiscountResolverService,
  EntitlementResolverService,
  InvoiceResolverService,
  PricingResolverService,
  QuantityResolverService,
  SubscriptionResolverService,
} from './resolvers';
import { BillingLegacyBackfillService } from './migration/billing-legacy-backfill.service';
import { BillingSandboxCanonicalizationService } from './migration/billing-sandbox-canonicalization.service';
import { SubscriptionPricePreviewService } from './subscription-price-preview.service';
import { BillingQuantityService } from './billing-quantity.service';
import { BillingQuantityVehicleIntegration } from './billing-quantity-vehicle.integration';
import { BillingVehicleRegistryOffboardProjection } from './registry-lifecycle/billing-vehicle-registry-offboard.projection';
import { BillingPeriodResolverService } from './billing-period-resolver.service';
import { UsageSnapshotService } from './usage-snapshot.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { MasterSubscriptionController } from './master-subscription.controller';
import { BillingSubscriptionAdminService } from './billing-subscription-admin.service';
import { BillingCommandService } from './billing-command.service';
import { BillingCommandOrchestratorService } from './billing-command-orchestrator.service';
import { BillingDomainEventOutboxService } from './billing-domain-event-outbox.service';
import { BillingDomainEventOutboxRepository } from './billing-domain-event-outbox.repository';
import { BillingDomainEventOutboxProcessorService } from './billing-domain-event-outbox.processor.service';
import { BillingDomainEventOutboxReplayService } from './billing-domain-event-outbox-replay.service';
import { BillingDomainEventOutboxWorkerService } from './billing-domain-event-outbox.worker.service';
import { BillingStripeCatalogV2OutboxProcessorService } from './billing-stripe-catalog-v2-outbox.processor.service';
import { BillingStripeCatalogV2OutboxWorkerService } from './billing-stripe-catalog-v2-outbox.worker.service';
import { BillingStripeDiscountProjectionOutboxProcessorService } from './billing-stripe-discount-projection-outbox.processor.service';
import { BillingStripeDiscountProjectionOutboxWorkerService } from './billing-stripe-discount-projection-outbox.worker.service';
import { StripeDiscountProjectionService } from './stripe/discount-projection/stripe-discount-projection.service';
import { BillingEmailContextService } from './email/billing-email-context.service';
import { BillingEmailSenderService } from './email/billing-email-sender.service';
import { BillingDomainEventEmailProcessorService } from './email/billing-domain-event-email.processor.service';
import { BillingDomainEventEmailWorkerService } from './email/billing-domain-event-email.worker.service';
import { BillingDunningNotificationProcessorService } from './email/billing-dunning-notification.processor.service';
import { BillingDunningNotificationWorkerService } from './email/billing-dunning-notification.worker.service';
import { BillingEmailRecipientService } from './email/billing-email-recipient.service';
import { BillingEmailSuppressionService } from './email/billing-email-suppression.service';
import { BillingEmailDeliveryAuditService } from './email/billing-email-delivery-audit.service';
import { BillingEmailResendService } from './email/billing-email-resend.service';
import { BillingEmailDeliveryController } from './email/billing-email-delivery.controller';
import { BillingEntitlementResolverModule } from './billing-entitlement-resolver.module';
import { StripeCatalogMappingService } from './stripe-catalog-mapping.service';
import { StripeCatalogMappingController } from './stripe-catalog-mapping.controller';
import { StripeCatalogSyncService } from './stripe-catalog-sync.service';
import { StripeSubscriptionOrchestratorService } from './stripe-subscription-orchestrator.service';
import { StripePaymentMethodService } from './stripe-payment-method.service';
import { StripeWebhookDispatcherService } from './stripe-webhook-dispatcher.service';
import { StripePaymentLedgerService } from './stripe-payment-ledger.service';
import { BillingPaymentLedgerService } from './billing-payment-ledger.service';
import { BillingManualPaymentService } from './billing-manual-payment.service';
import { BillingReconciliationService } from './billing-reconciliation.service';
import { BillingSubscriptionsOperationalService } from './billing-subscriptions-operational.service';
import { BillingMonitoringService } from './billing-monitoring.service';
import { StripeWebhookProcessorService } from './stripe-webhook.processor';
import { StripeWebhookLifecycleAdapterService } from './stripe-webhook-lifecycle-adapter.service';
import { BillingDashboardKpiFinancialReader } from './dashboard-kpi/billing-dashboard-kpi-financial.reader';
import { BillingDashboardKpiProducerService } from './dashboard-kpi/billing-dashboard-kpi-producer.service';
import { BillingDashboardKpiReadController } from './dashboard-kpi/billing-dashboard-kpi-read.controller';
import { BillingStripeMetricsService } from './observability/billing-stripe-metrics.service';
import { BillingStripeMetricsRefreshService } from './observability/billing-stripe-metrics-refresh.service';
import { EntitlementShadowCompareWorkerService } from './entitlement-shadow-compare.worker';
import { GraceStateService } from './dunning/grace-state.service';
import { DiscountLifecycleService } from './discount-lifecycle.service';
import { CommercialReadStateService } from './commercial-read-state.service';
import { FreeLicenseModule } from './free-license/free-license.module';

@Module({
  imports: [OutboundEmailModule, BillingEntitlementResolverModule, FreeLicenseModule],
  controllers: [
    BillingController,
    StripeWebhookController,
    MasterSubscriptionController,
    StripeCatalogMappingController,
    BillingEmailDeliveryController,
    BillingDashboardKpiReadController,
  ],
  providers: [
    BillingService,
    PricebookService,
    PricebookMutationAuthorityService,
    PriceVersionAssignabilityService,
    SubscriptionPriceAssignmentService,
    SubscriptionScheduledPriceAssignmentExecutorService,
    SubscriptionScheduledPriceAssignmentWorkerService,
    PricebookSafeDeleteRuntimeAttestationService,
    PricebookMutationsDrainingGuard,
    BillingFinancialPermissionGuard,
    BillingUsageService,
    BillingAuditService,
    BillableVehiclesService,
    BillingPriceResolutionService,
    BillingSummaryService,
    TenantSubscriptionOverviewService,
    TenantBillingInvoicesService,
    TenantBillingPaymentsService,
    TenantBillingPaymentMethodsService,
    TenantBillingVehicleLicensesService,
    TenantBillingTariffService,
    TenantBillableVehiclesListService,
    TenantVehicleBillingChangesService,
    TenantBillingPaymentsListService,
    TenantBillingContractHistoryService,
    TenantBillingEmailHistoryService,
    BillingAdminService,
    StripeBillingService,
    StripeInvoiceMirrorService,
    StripeWebhookService,
    StripePreparedService,
    SubscriptionResolverService,
    PricingResolverService,
    QuantityResolverService,
    DiscountResolverService,
    InvoiceResolverService,
    EntitlementResolverService,
    StripeBillingAdapter,
    BillingEventPublisher,
    BillingStripeSyncListenerService,
    BillingLegacyBackfillService,
    BillingSandboxCanonicalizationService,
    SubscriptionPricePreviewService,
    BillingQuantityService,
    BillingQuantityVehicleIntegration,
    BillingVehicleRegistryOffboardProjection,
    BillingPeriodResolverService,
    UsageSnapshotService,
    SubscriptionLifecycleService,
    DiscountLifecycleService,
    BillingSubscriptionAdminService,
    BillingCommandService,
    BillingCommandOrchestratorService,
    BillingDomainEventOutboxService,
    BillingDomainEventOutboxRepository,
    BillingDomainEventOutboxProcessorService,
    BillingDomainEventOutboxReplayService,
    BillingDomainEventOutboxWorkerService,
    BillingStripeCatalogV2OutboxProcessorService,
    BillingStripeCatalogV2OutboxWorkerService,
    StripeDiscountProjectionService,
    BillingStripeDiscountProjectionOutboxProcessorService,
    BillingStripeDiscountProjectionOutboxWorkerService,
    BillingEmailContextService,
    BillingEmailSenderService,
    BillingEmailRecipientService,
    BillingEmailSuppressionService,
    BillingEmailDeliveryAuditService,
    BillingEmailResendService,
    BillingDomainEventEmailProcessorService,
    BillingDomainEventEmailWorkerService,
    StripeCatalogMappingService,
    StripeCatalogSyncService,
    StripeSubscriptionOrchestratorService,
    StripePaymentMethodService,
    StripeWebhookDispatcherService,
    StripeWebhookLifecycleAdapterService,
    BillingPaymentLedgerService,
    BillingManualPaymentService,
    BillingReconciliationService,
    BillingSubscriptionsOperationalService,
    BillingMonitoringService,
    StripePaymentLedgerService,
    StripeWebhookProcessorService,
    BillingDashboardKpiFinancialReader,
    BillingDashboardKpiProducerService,
    BillingStripeMetricsService,
    BillingStripeMetricsRefreshService,
    EntitlementShadowCompareWorkerService,
    GraceStateService,
    BillingDunningNotificationProcessorService,
    BillingDunningNotificationWorkerService,
    CommercialReadStateService,
  ],
  exports: [
    BillingService,
    PricebookService,
    PricebookMutationAuthorityService,
    PriceVersionAssignabilityService,
    BillingUsageService,
    BillingAuditService,
    BillableVehiclesService,
    BillingPriceResolutionService,
    BillingSummaryService,
    TenantSubscriptionOverviewService,
    TenantBillingInvoicesService,
    TenantBillingPaymentsService,
    TenantBillingPaymentMethodsService,
    TenantBillingVehicleLicensesService,
    TenantBillingTariffService,
    TenantBillableVehiclesListService,
    TenantVehicleBillingChangesService,
    TenantBillingPaymentsListService,
    TenantBillingContractHistoryService,
    TenantBillingEmailHistoryService,
    BillingAdminService,
    StripeBillingService,
    StripeInvoiceMirrorService,
    StripeWebhookService,
    StripePreparedService,
    SubscriptionResolverService,
    PricingResolverService,
    QuantityResolverService,
    DiscountResolverService,
    InvoiceResolverService,
    EntitlementResolverService,
    StripeBillingAdapter,
    BillingEventPublisher,
    BillingStripeSyncListenerService,
    BillingLegacyBackfillService,
    BillingSandboxCanonicalizationService,
    SubscriptionPricePreviewService,
    BillingQuantityService,
    BillingQuantityVehicleIntegration,
    BillingVehicleRegistryOffboardProjection,
    BillingPeriodResolverService,
    UsageSnapshotService,
    SubscriptionLifecycleService,
    DiscountLifecycleService,
    BillingSubscriptionAdminService,
    BillingCommandService,
    BillingCommandOrchestratorService,
    BillingDomainEventOutboxService,
    BillingDomainEventOutboxRepository,
    BillingDomainEventOutboxProcessorService,
    BillingDomainEventOutboxReplayService,
    BillingDomainEventOutboxWorkerService,
    BillingStripeCatalogV2OutboxProcessorService,
    BillingStripeCatalogV2OutboxWorkerService,
    StripeDiscountProjectionService,
    BillingStripeDiscountProjectionOutboxProcessorService,
    BillingStripeDiscountProjectionOutboxWorkerService,
    BillingEmailContextService,
    BillingEmailSenderService,
    BillingEmailRecipientService,
    BillingEmailSuppressionService,
    BillingEmailDeliveryAuditService,
    BillingEmailResendService,
    BillingDomainEventEmailProcessorService,
    BillingDomainEventEmailWorkerService,
    StripeCatalogMappingService,
    StripeCatalogSyncService,
    StripeSubscriptionOrchestratorService,
    StripePaymentMethodService,
    StripeWebhookDispatcherService,
    StripeWebhookLifecycleAdapterService,
    BillingPaymentLedgerService,
    BillingManualPaymentService,
    BillingReconciliationService,
    BillingSubscriptionsOperationalService,
    BillingMonitoringService,
    StripePaymentLedgerService,
    StripeWebhookProcessorService,
    BillingDashboardKpiProducerService,
    BillingStripeMetricsService,
    BillingEntitlementResolverModule,
  ],
})
export class BillingModule {}
