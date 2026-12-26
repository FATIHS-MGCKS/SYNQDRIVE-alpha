import {

  Controller,

  Get,

  Post,

  Put,

  Delete,

  Body,

  Param,

  Query,

  Req,

  Headers,

  UseGuards,

  UseFilters,

  NotFoundException,

  BadRequestException,

  ServiceUnavailableException,

} from '@nestjs/common';

import { BillingService } from './billing.service';

import { PricebookService } from './pricebook.service';

import { BillingUsageService } from './billing-usage.service';

import { BillingAdminService } from './billing-admin.service';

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

import { BillableVehiclesService } from './billable-vehicles.service';

import { StripePreparedService } from './stripe-prepared.service';

import { BillingPaymentLedgerService } from './billing-payment-ledger.service';

import { BillingManualPaymentService } from './billing-manual-payment.service';

import { BillingReconciliationService } from './billing-reconciliation.service';
import { BillingSubscriptionsOperationalService } from './billing-subscriptions-operational.service';
import { BillingSubscriptionsOperationalQueryDto } from './dto/billing-subscriptions-operational.dto';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';

import { PrismaService } from '@shared/database/prisma.service';

import { RolesGuard } from '@shared/auth/roles.guard';

import { PermissionsGuard } from '@shared/auth/permissions.guard';

import { RequirePermission } from '@shared/decorators/require-permission.decorator';

import { Roles } from '@shared/decorators/roles.decorator';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { RequireMasterBilling } from '@shared/decorators/require-master-billing.decorator';

import { PaginationParams } from '@shared/utils/pagination';

import { resolveOrgScope } from './billing-scope.util';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';

import {

  AdminInvoiceQueryDto,

  AdminBillingListQueryDto,

  AuditLogQueryDto,

  CreatePriceBookDto,

  CreatePriceVersionDto,

  CreateSubscriptionDto,

  PublishPriceVersionDto,

  SaveDraftPriceVersionDto,

  SimulatePriceVersionDto,

  StripeCustomerPortalDto,

  CreateSetupIntentDto,

  RecordManualPaymentDto,

  RunBillingReconciliationDto,

  BillingOutboxPrimaryReplayDto,

  PushOrganizationStripeDto,

} from './dto/billing.dto';
import { BillingAuditService } from './billing-audit.service';
import { BillingDomainEventOutboxReplayService } from './billing-domain-event-outbox-replay.service';
import { draftRevisionRequired } from './pricebook-mutation.errors';
import { PricebookSafeDeleteRuntimeAttestationService } from './pricebook-safe-delete-runtime-attestation.service';
import { PricebookMutationsDrainingGuard } from './pricebook-mutations-draining.guard';
import { PricebookMutationsDrainingExceptionFilter } from './pricebook-mutations-draining-exception.filter';
import { PricebookMutationRoute } from './pricebook-mutations-draining.decorator';
import { RequireBillingFinancialPermission } from './billing-permission.matrix';
import { BillingFinancialPermissionGuard } from './billing-financial-permission.guard';
import {
  getPricebookMutationsDrainingRetryAfterSeconds,
  isPricebookMutationsDrainingEnabled,
} from './pricebook-mutations-draining.config';

import { TenantInvoiceQueryDto } from './dto/tenant-billing-invoices.dto';
import {
  TenantCreateSetupIntentDto,
  TenantCustomerPortalDto,
} from './dto/tenant-billing-payment-methods.dto';
import {
  TenantBillingEmailHistoryQueryDto,
  TenantContractHistoryQueryDto,
  TenantPaymentListQueryDto,
  TenantVehicleLicenseQueryDto,
} from './dto/tenant-billing-history.dto';
import { TenantBillableVehicleListQueryDto } from './dto/tenant-billing-tariff.dto';



@Controller()

@UseGuards(
  RolesGuard,
  PermissionsGuard,
  BillingFinancialPermissionGuard,
  MasterAdminMfaGuard,
  MasterBillingDelegateMfaGuard,
  PricebookMutationsDrainingGuard,
)

@UseFilters(PricebookMutationsDrainingExceptionFilter)

@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_BILLING)

export class BillingController {

  constructor(

    private readonly billingService: BillingService,

    private readonly pricebookService: PricebookService,

    private readonly usageService: BillingUsageService,

    private readonly adminService: BillingAdminService,

    private readonly summaryService: BillingSummaryService,

    private readonly subscriptionOverviewService: TenantSubscriptionOverviewService,

    private readonly tenantInvoicesService: TenantBillingInvoicesService,

    private readonly tenantPaymentsService: TenantBillingPaymentsService,

    private readonly tenantPaymentMethodsService: TenantBillingPaymentMethodsService,

    private readonly tenantVehicleLicensesService: TenantBillingVehicleLicensesService,

    private readonly tenantTariffService: TenantBillingTariffService,

    private readonly tenantBillableVehiclesListService: TenantBillableVehiclesListService,

    private readonly tenantVehicleBillingChangesService: TenantVehicleBillingChangesService,

    private readonly tenantPaymentsListService: TenantBillingPaymentsListService,

    private readonly tenantContractHistoryService: TenantBillingContractHistoryService,

    private readonly tenantEmailHistoryService: TenantBillingEmailHistoryService,

    private readonly billableVehiclesService: BillableVehiclesService,

    private readonly stripePreparedService: StripePreparedService,

    private readonly paymentLedgerService: BillingPaymentLedgerService,

    private readonly manualPaymentService: BillingManualPaymentService,

    private readonly reconciliationService: BillingReconciliationService,

    private readonly operationalSubscriptionsService: BillingSubscriptionsOperationalService,

    private readonly prisma: PrismaService,

    private readonly safeDeleteAttestation: PricebookSafeDeleteRuntimeAttestationService,

    private readonly subscriptionLifecycle: SubscriptionLifecycleService,

    private readonly billingAudit: BillingAuditService,

    private readonly outboxReplay: BillingDomainEventOutboxReplayService,

  ) {}



  // ── Tenant billing ───────────────────────────────────────────────────────



  @Get('billing/summary')

  @RequirePermission('billing', 'read')

  async getBillingSummary(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.summaryService.getSummary(scoped);

  }



  @Get('billing/billable-vehicles')

  @RequirePermission('billing', 'read')

  async getBillableVehicles(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    const result =

      await this.billableVehiclesService.getBillableConnectedVehiclesForOrganization(scoped);

    return {

      connectedVehicleCount: result.connectedVehicleCount,

      billableVehicleCount: result.billableVehicleCount,

      billableVehicles: result.billableVehicles,

      excludedVehicles: result.excludedVehicles,

      counts: {

        connected: result.connectedVehicleCount,

        billable: result.billableVehicleCount,

        excluded: result.excludedVehicles.length,

      },

    };

  }



  @Get('billing/next-invoice-preview')

  @RequirePermission('billing', 'read')

  async getNextInvoicePreview(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.summaryService.getNextInvoicePreview(scoped);

  }



  @Get('billing/subscription/overview')

  @RequirePermission('billing', 'read')

  async getSubscriptionOverview(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.subscriptionOverviewService.getOverview(scoped);

  }



  @Get('billing/subscription/tariff')

  @RequirePermission('billing', 'read')

  async getSubscriptionTariff(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantTariffService.getTariff(scoped);

  }



  @Get('billing/billable-vehicles/list')

  @RequirePermission('billing', 'read')

  async listBillableVehicles(

    @Query('orgId') orgId: string | undefined,

    @Query() query: TenantBillableVehicleListQueryDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantBillableVehiclesListService.listVehicles(scoped, query);

  }



  @Get('billing/vehicle-billing/changes')

  @RequirePermission('billing', 'read')

  async listVehicleBillingChanges(

    @Query('orgId') orgId: string | undefined,

    @Query() query: TenantVehicleLicenseQueryDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantVehicleBillingChangesService.listChanges(scoped, query);

  }



  @Get('billing/subscriptions')

  @RequirePermission('billing', 'read')

  async findSubscriptions(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.billingService.findSubscription(scoped);

  }



  @Get('billing/invoices')

  @RequirePermission('billing', 'read')

  async findInvoices(

    @Query('orgId') orgId: string | undefined,

    @Query() query: TenantInvoiceQueryDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantInvoicesService.listInvoices(scoped, query);

  }



  @Get('billing/invoices/:invoiceId')

  @RequirePermission('billing', 'read')

  async getInvoiceDetail(

    @Param('invoiceId') invoiceId: string,

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantInvoicesService.getInvoiceDetail(scoped, invoiceId);

  }



  @Get('billing/invoices/:invoiceId/hosted')

  @RequirePermission('billing', 'read')

  async getInvoiceHostedUrl(

    @Param('invoiceId') invoiceId: string,

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantInvoicesService.getHostedInvoiceUrl(scoped, invoiceId);

  }



  @Get('billing/invoices/:invoiceId/pdf')

  @RequirePermission('billing', 'read')

  async getInvoicePdfUrl(

    @Param('invoiceId') invoiceId: string,

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantInvoicesService.getInvoicePdfUrl(scoped, invoiceId);

  }



  @Get('billing/invoices/:invoiceId/payments')

  @RequirePermission('billing', 'read')

  async getInvoicePayments(

    @Param('invoiceId') invoiceId: string,

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantPaymentsService.getInvoicePaymentHistory(scoped, invoiceId);

  }



  @Get('billing/payments')

  @RequirePermission('billing', 'read')

  async listPayments(

    @Query('orgId') orgId: string | undefined,

    @Query() query: TenantPaymentListQueryDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantPaymentsListService.listPayments(scoped, query);

  }



  @Get('billing/vehicle-licenses')

  @RequirePermission('billing', 'read')

  async listVehicleLicenses(

    @Query('orgId') orgId: string | undefined,

    @Query() query: TenantVehicleLicenseQueryDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantVehicleLicensesService.listVehicleLicenses(scoped, query);

  }



  @Get('billing/contract/history')

  @RequirePermission('billing', 'read')

  async listContractHistory(

    @Query('orgId') orgId: string | undefined,

    @Query() query: TenantContractHistoryQueryDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantContractHistoryService.listContractHistory(scoped, query);

  }



  @Get('billing/email-deliveries')

  @RequirePermission('billing', 'read')

  async listBillingEmailDeliveries(

    @Query('orgId') orgId: string | undefined,

    @Query() query: TenantBillingEmailHistoryQueryDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantEmailHistoryService.listEmailHistory(scoped, query);

  }



  @Get('billing/subscriptions/:id')

  @RequirePermission('billing', 'read')

  async findSubscriptionById(@Param('id') id: string, @Req() req: any) {

    const sub = await this.billingService.findSubscriptionById(id);

    if (!sub) throw new NotFoundException('Subscription not found');

    const user = req?.user;

    if (user?.platformRole !== 'MASTER_ADMIN') {

      const jwtOrg: string | undefined = user?.organizationId;

      if (!jwtOrg || (sub as any).organizationId !== jwtOrg) {

        throw new NotFoundException('Subscription not found');

      }

    }

    return sub;

  }



  /**
   * @deprecated Retired when `BILLING_LEGACY_CREATE_BLOCKED=true` or lifecycle ingress is active.
   * Use `POST billing/lifecycle/commands` (`cbe.lifecycle-command.v1`) instead.
   */
  @Post('billing/subscriptions')

  @RequireBillingFinancialPermission('billing:lifecycle:write')

  @Roles('MASTER_ADMIN')

  async createSubscription(

    @Body() body: CreateSubscriptionDto,

    @Req() req: any,

  ) {

    return this.billingService.createSubscription(

      body.orgId,

      body.stripeCustomerId,

      body.stripeSubscriptionId,

      req?.user?.id,

    );

  }



  /**
   * Canonical CBE lifecycle command ingress (`cbe.lifecycle-command.v1` → `cbe.lifecycle-command-result.v1`).
   * Structured `rejectCode` values are defined in `LifecycleCommandRejectCode` (billing domain).
   * Gated by `BILLING_LIFECYCLE_INGRESS_ENABLED` / `BILLING_LIFECYCLE_INGRESS_SHADOW` (default off).
   */
  @Post('billing/lifecycle/commands')
  @RequireBillingFinancialPermission('billing:lifecycle:write')
  @Roles('MASTER_ADMIN')
  async ingestLifecycleCommand(@Body() body: unknown, @Req() req: any) {
    return this.subscriptionLifecycle.ingestLifecycleCommand(body, {
      actorUserId: req?.user?.id,
    });
  }



  @Get('billing/usage/preview')

  @RequirePermission('billing', 'read')

  async previewUsage(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.usageService.previewUsage(scoped);

  }



  @Get('billing/usage/snapshots')

  @RequirePermission('billing', 'read')

  async listUsageSnapshots(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.usageService.listUsageSnapshots(scoped);

  }



  @Get('billing/payment-methods')

  @RequirePermission('billing', 'read')

  async listPaymentMethods(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantPaymentMethodsService.listPaymentMethods(scoped);

  }



  @Get('billing/payment-method')

  @RequirePermission('billing', 'read')

  async getDefaultPaymentMethod(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantPaymentMethodsService.getDefaultPaymentMethod(scoped);

  }



  @Post('billing/stripe/customer-portal')

  @RequireBillingFinancialPermission('billing:write')

  @RequirePermission('billing', 'write')

  async createCustomerPortal(

    @Query('orgId') orgId: string | undefined,

    @Body() body: TenantCustomerPortalDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantPaymentMethodsService.createCustomerPortalSession(scoped, body?.returnUrl);

  }



  @Post('billing/stripe/setup-intent')

  @RequireBillingFinancialPermission('billing:write')

  @RequirePermission('billing', 'write')

  async createSetupIntent(

    @Query('orgId') orgId: string | undefined,

    @Body() body: TenantCreateSetupIntentDto,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantPaymentMethodsService.createSetupIntent(scoped, body?.paymentMethodType);

  }



  @Post('billing/stripe/sync-payment-methods')

  @RequireBillingFinancialPermission('billing:write')

  @RequirePermission('billing', 'write')

  async syncPaymentMethods(

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.stripePreparedService.syncPaymentMethods(scoped);

  }



  @Post('billing/payment-methods/:paymentMethodId/set-default')

  @RequireBillingFinancialPermission('billing:write')

  @RequirePermission('billing', 'write')

  async setDefaultPaymentMethod(

    @Param('paymentMethodId') paymentMethodId: string,

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantPaymentMethodsService.setDefaultPaymentMethod(scoped, paymentMethodId);

  }



  @Delete('billing/payment-methods/:paymentMethodId')

  @RequireBillingFinancialPermission('billing:write')

  @RequirePermission('billing', 'write')

  async detachPaymentMethod(

    @Param('paymentMethodId') paymentMethodId: string,

    @Query('orgId') orgId: string | undefined,

    @Req() req: any,

  ) {

    const scoped = resolveOrgScope(req?.user, orgId);

    return this.tenantPaymentMethodsService.detachPaymentMethod(scoped, paymentMethodId);

  }



  // ── Master Admin ─────────────────────────────────────────────────────────



  @Get('admin/billing/overview')

  @Roles('MASTER_ADMIN')

  async getAdminOverview() {

    return this.adminService.getOverview();

  }



  @Get('admin/billing/overview/operational')

  @Roles('MASTER_ADMIN')

  async getAdminOverviewOperational() {

    return this.operationalSubscriptionsService.getOverviewOperational();

  }



  @Get('admin/billing/subscriptions/operational')

  @Roles('MASTER_ADMIN')

  async listOperationalSubscriptions(@Query() query: BillingSubscriptionsOperationalQueryDto) {

    return this.operationalSubscriptionsService.findAllOperational(query);

  }



  @Get('admin/billing/subscriptions/operational/:organizationId')

  @Roles('MASTER_ADMIN')

  async getOperationalSubscriptionDetail(@Param('organizationId') organizationId: string) {

    return this.operationalSubscriptionsService.getOperationalDetail(organizationId);

  }



  @Get('admin/billing/attention-queue')

  @Roles('MASTER_ADMIN')

  async listBillingAttentionQueue(@Query() query: BillingSubscriptionsOperationalQueryDto) {

    return this.operationalSubscriptionsService.findAllOperational({

      ...query,

      attention: query.attention ?? 'yes',

      sort: query.sort ?? 'attention',

    });

  }



  @Get('admin/billing/reconciliation/drifts/operational')

  @Roles('MASTER_ADMIN')

  async listOperationalReconciliationDrifts(

    @Query('organizationId') organizationId?: string,

    @Query('severity') severity?: string,

  ) {

    return this.operationalSubscriptionsService.findEnrichedDrifts({

      organizationId,

      severity,

    });

  }



  @Get('admin/billing/organizations')

  @Roles('MASTER_ADMIN')

  async listOrganizationsBilling() {

    return this.adminService.listOrganizationsBilling();

  }



  @Post('admin/billing/organizations/:orgId/sync-stripe')

  @RequireBillingFinancialPermission('billing:stripe_ops:write')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async syncOrganizationStripe(@Param('orgId') orgId: string) {

    return this.stripePreparedService.syncOrganizationStripe(orgId);

  }



  @Post('admin/billing/organizations/:orgId/push-stripe')

  @RequireBillingFinancialPermission('billing:stripe_ops:write')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async pushOrganizationStripe(

    @Param('orgId') orgId: string,

    @Body() body: PushOrganizationStripeDto,

    @Req() req: any,

  ) {

    const result = await this.stripePreparedService.pushOrganizationStripe({

      organizationId: orgId,

      subscriptionId: body.subscriptionId,

      actorUserId: req?.user?.id,

    });

    await this.billingAudit.log({

      organizationId: orgId,

      actorUserId: req?.user?.id,

      action: 'BILLING_STRIPE_PUSH_WORKFLOW',

      entityType: 'Organization',

      entityId: orgId,

      reason: body.reason?.trim() || null,

      after: {

        direction: result.direction,

        workflow: result.workflow,

        synced: result.synced,

        subscriptionId:

          'subscriptionId' in result ? (result.subscriptionId as string | null) : null,

      },

    });

    return result;

  }



  @Post('admin/billing/domain-event-outbox/deliveries/:deliveryId/replay')

  @RequireBillingFinancialPermission('billing:outbox:replay')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async replayBillingOutboxDelivery(

    @Param('deliveryId') deliveryId: string,

    @Body() body: BillingOutboxPrimaryReplayDto,

    @Headers('idempotency-key') idempotencyKey: string | undefined,

    @Req() req: any,

  ) {

    return this.outboxReplay.replayPrimaryDeadLetter({

      deliveryId,

      actorUserId: req?.user?.id,

      reason: body.reason,

      idempotencyKey: idempotencyKey ?? null,

    });

  }



  @Post('admin/billing/organizations/:orgId/sync-payment-methods')

  @RequireBillingFinancialPermission('billing:payment_method:admin')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async syncOrganizationPaymentMethods(@Param('orgId') orgId: string) {

    return this.stripePreparedService.syncPaymentMethods(orgId);

  }



  @Post('admin/billing/organizations/:orgId/payment-methods/:paymentMethodId/set-default')

  @RequireBillingFinancialPermission('billing:payment_method:admin')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async adminSetDefaultPaymentMethod(

    @Param('orgId') orgId: string,

    @Param('paymentMethodId') paymentMethodId: string,

  ) {

    return this.stripePreparedService.setDefaultPaymentMethod(orgId, paymentMethodId);

  }



  @Delete('admin/billing/organizations/:orgId/payment-methods/:paymentMethodId')

  @RequireBillingFinancialPermission('billing:payment_method:admin')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async adminDetachPaymentMethod(

    @Param('orgId') orgId: string,

    @Param('paymentMethodId') paymentMethodId: string,

  ) {

    return this.stripePreparedService.detachPaymentMethod(orgId, paymentMethodId);

  }



  @Get('admin/billing/invoices')

  @Roles('MASTER_ADMIN')

  async listAdminInvoices(@Query() query: AdminInvoiceQueryDto) {

    return this.adminService.listInvoices(query);

  }



  @Get('admin/billing/invoices/:invoiceId')

  @Roles('MASTER_ADMIN')

  async getAdminInvoice(@Param('invoiceId') invoiceId: string) {

    const invoice = await this.adminService.getInvoice(invoiceId);

    if (!invoice) throw new NotFoundException('Invoice not found');

    return invoice;

  }



  @Get('admin/billing/invoices/:invoiceId/payments')

  @Roles('MASTER_ADMIN')

  async getAdminInvoicePayments(@Param('invoiceId') invoiceId: string) {

    const invoice = await this.adminService.getInvoice(invoiceId);

    if (!invoice) throw new NotFoundException('Invoice not found');

    return this.tenantPaymentsService.getInvoicePaymentHistory(

      invoice.subscription.organizationId,

      invoiceId,

    );

  }



  @Get('admin/billing/payments')

  @Roles('MASTER_ADMIN')

  async listAdminPayments(@Query() query: AdminBillingListQueryDto) {

    return this.adminService.listAdminPayments(query);

  }



  @Get('admin/billing/payment-attempts')

  @Roles('MASTER_ADMIN')

  async listAdminPaymentAttempts(@Query() query: AdminBillingListQueryDto) {

    return this.adminService.listAdminPaymentAttempts(query);

  }



  @Get('admin/billing/refunds')

  @Roles('MASTER_ADMIN')

  async listAdminRefunds(@Query() query: AdminBillingListQueryDto) {

    return this.adminService.listAdminRefunds(query);

  }



  @Get('admin/billing/credit-notes')

  @Roles('MASTER_ADMIN')

  async listAdminCreditNotes(@Query() query: AdminBillingListQueryDto) {

    return this.adminService.listAdminCreditNotes(query);

  }



  @Get('admin/billing/outbox-deliveries')

  @Roles('MASTER_ADMIN')

  async listAdminOutboxDeliveries(@Query() query: AdminBillingListQueryDto) {

    return this.adminService.listOutboxDeliveries(query);

  }



  @Post('admin/billing/invoices/:invoiceId/manual-payments')

  @RequireBillingFinancialPermission('billing:manual_payment:write')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async recordManualPayment(

    @Param('invoiceId') invoiceId: string,

    @Body() body: RecordManualPaymentDto,

    @Headers('idempotency-key') idempotencyKey: string | undefined,

    @Req() req: any,

  ) {

    if (!idempotencyKey) {

      throw new BadRequestException('Idempotency-Key header is required');

    }

    return this.manualPaymentService.recordManualPayment({

      invoiceId,

      organizationId: body.orgId,

      amountCents: body.amountCents,

      currency: body.currency,

      paymentType: body.paymentType,

      reference: body.reference ?? null,

      receiptNote: body.receiptNote ?? null,

      actorUserId: req?.user?.id,

      idempotencyKey,

    });

  }



  @Post('admin/billing/reconciliation/run')

  @RequireBillingFinancialPermission('billing:reconciliation:write')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async runBillingReconciliation(

    @Body() body: RunBillingReconciliationDto,

    @Req() req: any,

  ) {

    return this.reconciliationService.runBatch({

      organizationId: body.organizationId,

      runId: body.runId,

      cursor: body.cursor ?? null,

      batchSize: body.batchSize,

      dryRun: body.dryRun,

      actorUserId: req?.user?.id,

    });

  }



  @Get('admin/billing/reconciliation/drifts')

  @Roles('MASTER_ADMIN')

  async listBillingReconciliationDrifts(

    @Query('organizationId') organizationId?: string,

    @Query('subscriptionId') subscriptionId?: string,

  ) {

    return this.reconciliationService.listOpenDrifts({

      organizationId,

      subscriptionId,

    });

  }



  @Post('admin/billing/reconciliation/drifts/:driftId/resolve')

  @RequireBillingFinancialPermission('billing:reconciliation:write')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async resolveBillingReconciliationDrift(

    @Param('driftId') driftId: string,

    @Req() req: any,

  ) {

    return this.reconciliationService.resolveDrift(driftId, req?.user?.id);

  }



  @Post('admin/billing/reconciliation/drifts/:driftId/auto-fix')

  @RequireBillingFinancialPermission('billing:reconciliation:write')

  @Roles('MASTER_ADMIN')

  @UseGuards(MasterBillingGuard)

  @RequireMasterBilling()

  async autoFixBillingReconciliationDrift(

    @Param('driftId') driftId: string,

    @Req() req: any,

  ) {

    return this.reconciliationService.applyAutoFix(driftId, req?.user?.id);

  }



  @Get('admin/billing/audit-log')

  @Roles('MASTER_ADMIN')

  async listAuditLog(@Query() query: AuditLogQueryDto) {

    return this.adminService.listAuditLog(query);

  }



  @Get('admin/billing/subscriptions')

  @Roles('MASTER_ADMIN')

  async findAllSubscriptions(@Query() query: PaginationParams) {

    return this.billingService.findAllSubscriptions(query);

  }



  @Get('admin/billing/revenue-stats')

  @Roles('MASTER_ADMIN')

  async getRevenueStats() {

    return this.billingService.getRevenueStats();

  }



  @Get('admin/billing/pricebooks')

  @Roles('MASTER_ADMIN')

  async listPriceBooks() {

    return this.pricebookService.listPriceBooks();

  }



  @Get('admin/billing/pricebooks/config')

  @Roles('MASTER_ADMIN')

  async getPricingConfiguration() {

    return this.pricebookService.getPricingConfiguration();

  }



  @Get('admin/billing/pricebooks/mutation-capabilities')

  @Roles('MASTER_ADMIN')

  getPricebookMutationCapabilities() {

    const mutationsDraining = isPricebookMutationsDrainingEnabled();

    return {

      compositeSaveDraft: true,

      draftDeleteHttp: this.safeDeleteAttestation.isHttpDeleteEnabled(),

      lockVersionRequired: true,

      mutationsDraining,

      mutationsDrainingRetryAfterSeconds: mutationsDraining
        ? getPricebookMutationsDrainingRetryAfterSeconds()
        : null,

    };

  }



  @Get('admin/billing/pricebooks/:id')

  @Roles('MASTER_ADMIN')

  async getPriceBook(@Param('id') id: string) {

    return this.pricebookService.getPriceBook(id);

  }



  @Get('admin/billing/pricebooks/:id/versions')

  @Roles('MASTER_ADMIN')

  async listPriceBookVersions(@Param('id') id: string) {

    return this.pricebookService.listVersions(id);

  }



  @Post('admin/billing/pricebooks')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  @PricebookMutationRoute()

  async createPriceBook(@Body() body: CreatePriceBookDto, @Req() req: any) {

    return this.pricebookService.createPriceBook(body, req?.user?.id);

  }



  @Post('admin/billing/pricebooks/:priceBookId/versions')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  @PricebookMutationRoute()

  async createDraftVersion(

    @Param('priceBookId') priceBookId: string,

    @Body() body: CreatePriceVersionDto,

    @Req() req: any,

  ) {

    return this.pricebookService.createDraftVersion(priceBookId, {

      versionLabel: body.versionLabel,

      actorUserId: req?.user?.id,

    });

  }



  @Put('admin/billing/price-versions/:versionId/draft')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  @PricebookMutationRoute()

  async saveDraftPriceVersion(

    @Param('versionId') versionId: string,

    @Body() body: SaveDraftPriceVersionDto,

    @Req() req: any,

  ) {

    if (body.lockVersion == null) throw draftRevisionRequired();

    return this.pricebookService.saveDraftVersion(

      versionId,

      {

        lockVersion: body.lockVersion,

        versionLabel: body.versionLabel,

        effectiveFrom: body.effectiveFrom ? new Date(body.effectiveFrom) : null,

        tierMode: body.tierMode,

        tiers: body.tiers,

      },

      req?.user?.id,

    );

  }






  @Post('admin/billing/price-versions/:versionId/publish')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  @PricebookMutationRoute()

  async publishPriceVersion(

    @Param('versionId') versionId: string,

    @Body() body: PublishPriceVersionDto,

    @Req() req: any,

  ) {

    return this.pricebookService.publishVersion(

      versionId,

      req?.user?.id,

      body.effectiveFrom ? new Date(body.effectiveFrom) : undefined,

      body.allowUnpriced ?? false,

    );

  }



  @Post('admin/billing/price-versions/:versionId/duplicate')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  @PricebookMutationRoute()

  async duplicatePriceVersion(

    @Param('versionId') versionId: string,

    @Req() req: any,

  ) {

    return this.pricebookService.duplicatePublishedAsDraft(versionId, req?.user?.id);

  }



  @Post('admin/billing/price-versions/:versionId/archive')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  @PricebookMutationRoute()

  async archivePriceVersion(

    @Param('versionId') versionId: string,

    @Req() req: any,

  ) {

    return this.pricebookService.archiveVersion(versionId, req?.user?.id);

  }



  @Post('admin/billing/price-versions/:versionId/cancel-scheduled')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  @PricebookMutationRoute()

  async cancelScheduledPriceVersion(

    @Param('versionId') versionId: string,

    @Req() req: any,

  ) {

    return this.pricebookService.cancelScheduledPriceVersion(versionId, req?.user?.id);

  }



  @Delete('admin/billing/price-versions/:versionId')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  @PricebookMutationRoute()

  async deleteDraftPriceVersion(

    @Param('versionId') versionId: string,

    @Req() req: any,

  ) {

    if (!this.safeDeleteAttestation.isHttpDeleteEnabled()) {

      throw new ServiceUnavailableException({

        code: 'PRICE_VERSION_DELETE_NOT_ENABLED',

        message: 'PRICE_VERSION_DELETE_NOT_ENABLED',

      });

    }

    return this.pricebookService.deleteDraftVersion(versionId, req?.user?.id);

  }



  @Get('admin/billing/catalog-products')

  @Roles('MASTER_ADMIN')

  async listCatalogProducts() {

    return this.pricebookService.listCatalogProducts();

  }



  @Get('admin/billing/price-versions/:versionId/usage')

  @Roles('MASTER_ADMIN')

  async getPriceVersionUsage(@Param('versionId') versionId: string) {

    return this.pricebookService.getVersionUsage(versionId);

  }



  @Post('admin/billing/price-versions/:versionId/simulate')

  @RequireBillingFinancialPermission('billing:pricing:write')

  @Roles('MASTER_ADMIN')

  async simulatePriceVersion(

    @Param('versionId') versionId: string,

    @Body() body: SimulatePriceVersionDto,

  ) {

    return this.pricebookService.simulatePriceVersion(versionId, {

      vehicleCount: body.vehicleCount,

      discountPercentBps: body.discountPercentBps,

      discountCents: body.discountCents,

      taxRateBps: body.taxRateBps,

    });

  }



  @Get('admin/billing/payment-methods')

  @Roles('MASTER_ADMIN')

  async listAdminPaymentMethods() {

    return this.adminService.listPaymentMethodsAdmin();

  }



  @Get('admin/billing/stripe-status')

  @Roles('MASTER_ADMIN')

  async getStripeStatus() {

    return this.adminService.getStripeStatus();

  }



  @Get('admin/billing/webhook-events')

  @Roles('MASTER_ADMIN')

  async listWebhookEvents(@Query() query: AuditLogQueryDto) {

    return this.adminService.listWebhookEvents(query);

  }

}


